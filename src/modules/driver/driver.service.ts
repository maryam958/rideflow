import { ConflictException, Injectable ,NotFoundException} from '@nestjs/common';
import { CreateDriverDto } from './dto/create-driver.dto';
import { UpdateDriverDto } from './dto/update-driver.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Driver } from './entities/driver.entity';
import { User, UserRole } from '../user/entities/user.entity';
import { UpdateDriverStatusDto } from './dto/update-driver-status.dto';
import { Ride,RideStatus } from '../ride/entities/ride.entity';

@Injectable()
export class DriverService {
  constructor(
    @InjectRepository(Driver)
    private driverRepository: Repository<Driver>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Ride)
    private rideRepository: Repository<Ride>,
  ) {}

  async create(userId: number, dto: CreateDriverDto) {
    const existing = await this.driverRepository.findOne({
      where: { 
        user: {
          id: userId
        } },
    });

    if (existing) {
      throw new ConflictException('You are already registered as a driver');
    }

    const driver = this.driverRepository.create({
      licenseNumber: dto.licenseNumber,
      user: { id: userId },
    });
    const saved =await this.driverRepository.save(driver);

    await this.userRepository.update(userId,{role:UserRole.DRIVER});
    return saved;
    // return this.driverRepository.save(driver);
  }
  
  async updateStatus(userId: number, dto: UpdateDriverStatusDto) {
    const driver = await this.driverRepository.findOne({
      where: {
        user: { id: userId },
      },
    });

    if (!driver) {
      throw new NotFoundException(`Driver with ID ${userId} not found`);
    }

    // Check if driver has an active ride
    if (!dto.isOnline) {
      const activeRide = await this.rideRepository.findOne({
        where: {
          driver: { id: driver.id },
          status: In([RideStatus.ACCEPTED, RideStatus.ONGOING]),
        },
      });

      if (activeRide) {
        throw new ConflictException(
          'You cannot go offline while you have an active ride',
        );
      }
    }

    driver.isOnline = dto.isOnline;
    return this.driverRepository.save(driver);
  }
 

  findAll() {
    return `This action returns all driver`;
  }

  findOne(id: number) {
    return `This action returns a #${id} driver`;
  }

  update(id: number, updateDriverDto: UpdateDriverDto) {
    return `This action updates a #${id} driver`;
  }

  remove(id: number) {
    return `This action removes a #${id} driver`;
  }
}
