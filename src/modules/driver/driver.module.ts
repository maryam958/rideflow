import { Module } from '@nestjs/common';
import { DriverService } from './driver.service';
import { DriverController } from './driver.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Driver } from './entities/driver.entity';
import { User } from '../user/entities/user.entity';
import { Ride } from '../ride/entities/ride.entity';

@Module({
  imports:[TypeOrmModule.forFeature([Driver, User,Ride])],
  controllers: [DriverController],
  providers: [DriverService],
})
export class DriverModule {}
