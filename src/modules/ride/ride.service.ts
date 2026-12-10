import { Injectable, NotFoundException } from '@nestjs/common';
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
}
