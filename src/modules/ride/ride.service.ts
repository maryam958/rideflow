import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateRideDto } from './dto/create-ride.dto';
import { UpdateRideDto } from './dto/update-ride.dto';
import { Ride, RideStatus } from './entities/ride.entity';
import { In, IsNull, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { calculateDistanceKm } from './haversine';
import { Driver } from '../driver/entities/driver.entity';

@Injectable()
export class RideService {
  constructor(
    @InjectRepository(Ride)
    private rideRepository: Repository<Ride>,

    @InjectRepository(Driver)
    private driverRepository: Repository<Driver>,

    private config: ConfigService,
  ) {}

  async create(riderId: number, dto: CreateRideDto) {
    const distanceKm = calculateDistanceKm(
      dto.pickupLat,
      dto.pickupLng,
      dto.dropoffLat,
      dto.dropoffLng,
    );

    const pricePerKm = Number(this.config.get('PRICE_PER_KM'));
    const price = Math.round(distanceKm * pricePerKm * 100) / 100;

    const ride = this.rideRepository.create({
      ...dto,
      distanceKm: Math.round(distanceKm * 100) / 100,
      price,
      rider: { id: riderId },
    });

    return this.rideRepository.save(ride);
  }

  async findMyRides(riderId: number,status?: RideStatus,page=1,limit=10) {
    if (page < 1) {
      throw new BadRequestException('Page must be greater than 0');
    }

    if (limit < 1 || limit > 50) {
      throw new BadRequestException('Limit must be between 1 and 50');
    }
    const [rides, total] = await this.rideRepository.findAndCount({
    where: {
      rider: { id: riderId },
      ...(status && { status }),
    },
    order: {
      createdAt: 'DESC',
    },
    skip: (page - 1) * limit,
    take: limit,
  });

  return {
    data: rides,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
    }

  findAll() {
    return `This action returns all ride`;
  }

  async findOne(id: number, riderId: number) {
    const ride = await this.rideRepository.findOne({
      where: { id, rider: { id: riderId } },
    });
    if (!ride) {
      throw new NotFoundException(`Ride with ID ${id} not found`);
    }
    return ride;
  }

  update(id: number, updateRideDto: UpdateRideDto) {
    return `This action updates a #${id} ride`;
  }

  remove(id: number) {
    return `This action removes a #${id} ride`;
  }

  async findAvailableRides(userId: number) {
  // 1. Find the driver
  const driver = await this.driverRepository.findOne({
    where: { user: { id: userId } },
  });

  if (!driver) {
    throw new NotFoundException('Driver not found');
  }

  if (!driver.isOnline) {
    throw new ConflictException('You are offline');
  }

  // 2. Check if driver has an active ride
  const activeRide = await this.rideRepository.findOne({
    where: {
      driver: { id: driver.id },
      status: In([
        RideStatus.ACCEPTED,
        RideStatus.ONGOING,
      ]),
    },
  });

  // 3. If driver has an active ride, return empty array
  if (activeRide) {
    return [];
  }

  // 4. Return available rides
  return this.rideRepository.find({
    where: {
      status: RideStatus.REQUESTED,
      driver: IsNull(),
    },
    order: {
      createdAt: 'DESC',
    },
  });
}
 async acceptRide(rideId: number, userId: number) {
  return this.rideRepository.manager.transaction(
    async (manager) => {

      // 1. Find and lock the driver
      const driver = await manager
        .getRepository(Driver)
        .findOne({
          where: { user: { id: userId } },
          lock: { mode: 'pessimistic_write' },
        });

      if (!driver) {
        throw new NotFoundException('Driver not found');
      }

      if (!driver.isOnline) {
        throw new ConflictException('You are offline');
      }

      // 2. Check for active rides
      const activeRide = await manager
        .getRepository(Ride)
        .findOne({
          where: {
            driver: { id: driver.id },
            status: In([
              RideStatus.ACCEPTED,
              RideStatus.ONGOING,
            ]),
          },
        });

      if (activeRide) {
        throw new ConflictException(
          'You already have an active ride',
        );
      }

      // 3. Accept the ride
      const result = await manager
        .getRepository(Ride)
        .createQueryBuilder()
        .update(Ride)
        .set({
          driver: { id: driver.id },
          status: RideStatus.ACCEPTED,
        })
        .where('id = :rideId', { rideId })
        .andWhere('status = :status', {
          status: RideStatus.REQUESTED,
        })
        .andWhere('"driverId" IS NULL')
        .execute();

      if (result.affected === 0) {
        throw new ConflictException(
          'This ride is no longer available',
        );
      }

      return manager.getRepository(Ride).findOne({
        where: { id: rideId },
      });
    },
  );
}

async startRide(rideId: number, userId: number) {
  // 1. Find the driver
  const driver = await this.driverRepository.findOne({
    where: {
      user: { id: userId },
    },
  });

  if (!driver) {
    throw new NotFoundException('Driver not found');
  }

  // 2. Start the ride only if it belongs to this driver
  // and its status is ACCEPTED
  const result = await this.rideRepository
    .createQueryBuilder()
    .update(Ride)
    .set({
      status: RideStatus.ONGOING,
    })
    .where('id = :rideId', { rideId })
    .andWhere('"driverId" = :driverId', {
      driverId: driver.id,
    })
    .andWhere('status = :status', {
      status: RideStatus.ACCEPTED,
    })
    .execute();

  if (result.affected === 0) {
    throw new ConflictException(
      'Ride cannot be started. Check its status or driver assignment.',
    );
  }

  return this.rideRepository.findOne({
    where: { id: rideId },
  });
}
async completeRide(rideId: number, userId: number) {
  // 1. Find the driver
  const driver = await this.driverRepository.findOne({
    where: {
      user: { id: userId },
    },
  });

  if (!driver) {
    throw new NotFoundException('Driver not found');
  }

  // 2. Update the ride
  const result = await this.rideRepository
    .createQueryBuilder()
    .update(Ride)
    .set({
      status: RideStatus.COMPLETED,
    })
    .where('id = :rideId', { rideId })
    .andWhere('"driverId" = :driverId', {
      driverId: driver.id,
    })
    .andWhere('status = :status', {
      status: RideStatus.ONGOING,
    })
    .execute();

  // 3. Check if the ride was updated
  if (result.affected === 0) {
    throw new ConflictException(
      'Ride cannot be completed. Check its status or driver assignment.',
    );
  }

  // 4. Return the updated ride
  return this.rideRepository.findOne({
    where: { id: rideId },
  });
}


async cancelRide(rideId: number, userId: number) {

  // 1. Find the ride that belongs to this rider
  const ride = await this.rideRepository.findOne({
    where: {
      id: rideId,
      rider: { id: userId },
    },
  });

  if (!ride) {
    throw new NotFoundException('Ride not found');
  }

  // 2. Cancel the ride only if it is REQUESTED or ACCEPTED
  const result = await this.rideRepository
    .createQueryBuilder()
    .update(Ride)
    .set({
      status: RideStatus.CANCELLED,
      driver: null,
    })
    .where('id = :rideId', { rideId })
    .andWhere('"riderId" = :userId', { userId })
    .andWhere('status IN (:...statuses)', {
      statuses: [
        RideStatus.REQUESTED,
        RideStatus.ACCEPTED,
      ],
    })
    .execute();

  // 3. Check if the ride was updated
  if (result.affected === 0) {
    throw new ConflictException(
      'Ride cannot be cancelled',
    );
  }

  // 4. Return the updated ride
  return this.rideRepository.findOne({
    where: { id: rideId },
  });
}

async releaseRide(rideId: number, userId: number) {
  const driver = await this.driverRepository.findOne({
    where: {
      user: { id: userId },
    },
  });

  if (!driver) {
    throw new NotFoundException('Driver not found');
  }

  const result = await this.rideRepository
    .createQueryBuilder()
    .update(Ride)
    .set({
      status: RideStatus.REQUESTED,
      driver: null,
    })
    .where('id = :rideId', { rideId })
    .andWhere('"driverId" = :driverId', {
      driverId: driver.id,
    })
    .andWhere('status = :status', {
      status: RideStatus.ACCEPTED,
    })
    .execute();

  if (result.affected === 0) {
    throw new ConflictException('Ride cannot be cancelled');
  }

  return this.rideRepository.findOne({
    where: { id: rideId },
  });
}

async getMyActiveRide(userId: number) {
  // 1. Find the driver
  const driver = await this.driverRepository.findOne({
    where: {
      user: { id: userId },
    },
  });

  if (!driver) {
    throw new NotFoundException('Driver not found');
  }

  // 2. Find the driver's active ride
  const ride = await this.rideRepository.findOne({
    where: {
      driver: { id: driver.id },
      status: In([
        RideStatus.ACCEPTED,
        RideStatus.ONGOING,
      ]),
    },
    order: {
      createdAt: 'DESC',
    },
  });

  return ride;
}
async findDriverRides(userId: number,status?: RideStatus,page=1,limit=10) {
  const driver = await this.driverRepository.findOne({
    where: {
      user: { id: userId },
    },
  });

  if (!driver) {
    throw new NotFoundException('Driver not found');
  }
  if(page<1){
    throw new BadRequestException('Page number must be greater than 0');
  }
  if(limit<1 || limit>50){
    throw new BadRequestException('Limit must be greater than 0');
  }

 const [rides, total] = await this.rideRepository.findAndCount({
  where: {
    driver: { id: driver.id },
    ...(status && { status }),
  },
  order: {
    createdAt: 'DESC',
  },
  skip: (page - 1) * limit,
  take: limit,
});

return {
  data: rides,
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
};
}

}


