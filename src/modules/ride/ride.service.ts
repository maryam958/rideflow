import { Injectable } from '@nestjs/common';
import { CreateRideDto } from './dto/create-ride.dto';
import { UpdateRideDto } from './dto/update-ride.dto';
import { Ride } from './entities/ride.entity';
import { Repository } from 'typeorm';
import {InjectRepository} from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { calculateDistanceKm } from './haversine';

@Injectable()
export class RideService {
  constructor(
    @InjectRepository(Ride)
    private rideRepository: Repository<Ride>,
    private config: ConfigService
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
      distanceKm:Math.round(distanceKm * 100) / 100,
      price,
      rider: { id: riderId },
    });

    return this.rideRepository.save(ride);
  }


  findAll() {
    return `This action returns all ride`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ride`;
  }

  update(id: number, updateRideDto: UpdateRideDto) {
    return `This action updates a #${id} ride`;
  }

  remove(id: number) {
    return `This action removes a #${id} ride`;
  }
}
function injectRepository(Ride: any): (target: typeof RideService, propertyKey: undefined, parameterIndex: 0) => void {
  throw new Error('Function not implemented.');
}

