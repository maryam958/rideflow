import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateRideDto } from './dto/create-ride.dto';
import { UpdateRideDto } from './dto/update-ride.dto';
import { Ride, RideStatus } from './entities/ride.entity';
import { IsNull, Repository } from 'typeorm';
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

  async findMyRides(riderId: number) {
    return this.rideRepository.find({
      where: { rider: { id: riderId } },
      order: { createdAt: 'DESC' },
    });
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
    const driver = await this.driverRepository.findOne({
      where: {
        user: { id: userId },
      },
    });

    if (!driver) {
      throw new NotFoundException(`Driver with ID ${userId} not found`);
    }
    if (!driver.isOnline) {
      throw new NotFoundException('You must be online to view available rides');
    }
    return this.rideRepository.find({
      where: {
        status: RideStatus.REQUESTED,
        driver: IsNull(),
      },
    });
  }



  async acceptRide(rideId: number, userId: number) {
  // 1. Find the driver
  const driver = await this.driverRepository.findOne({
    where: {
      user: { id: userId },
    },
  });

  if (!driver) {
    throw new NotFoundException('Driver not found');
  }

  // 2. Check if driver is online
  if (!driver.isOnline) {
    throw new ForbiddenException('You must be online to accept a ride');
  }

  // 3. Check if ride exists
  const ride = await this.rideRepository.findOne({
    where: { id: rideId },
  });

  if (!ride) {
    throw new NotFoundException('Ride not found');
  }

  // 4. Accept the ride only if it is still available
  const result = await this.rideRepository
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
    throw new ConflictException('This ride is no longer available');
  }

  return this.rideRepository.findOne({
    where: { id: rideId },
  });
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
}


