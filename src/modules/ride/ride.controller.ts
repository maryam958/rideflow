import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards,Request,ParseIntPipe, Query, ParseEnumPipe, DefaultValuePipe  } from '@nestjs/common';
import { RideService } from './ride.service';
import { CreateRideDto } from './dto/create-ride.dto';
import { UpdateRideDto } from './dto/update-ride.dto';
import { RolesGuard } from '../auth/roles.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/entities/user.entity';
import { RideStatus } from './entities/ride.entity';
import { queryObjects } from 'v8';

@Controller('ride')
export class RideController {
  constructor(private readonly rideService: RideService) {}

  @Post()
  @UseGuards(JwtAuthGuard,RolesGuard)
  @Roles(UserRole.RIDER)
  create(
    @Request() req:{user:{sub:number}},
    @Body() dto: CreateRideDto) {
    return this.rideService.create(req.user.sub, dto);
  }


  @Get('my-rides')
  @UseGuards(JwtAuthGuard,RolesGuard)
  @Roles(UserRole.RIDER)
  findMyRides(@Request() req:{user:{sub:number}},
  @Query('status', new ParseEnumPipe(RideStatus, { optional: true }))
  status?: RideStatus,
  @Query('page',new DefaultValuePipe(1),new ParseIntPipe({
    errorHttpStatusCode: 400,
  })) 
  page?: number,
  @Query('limit',new DefaultValuePipe(10),new ParseIntPipe({
    errorHttpStatusCode: 400,
  })) 
  limit?: number,)
 {
    return this.rideService.findMyRides(req.user.sub,status,page,limit);
  }


  @Get()
  findAll() {
    return this.rideService.findAll();
  }


  @Get('details/:id')
  @UseGuards(JwtAuthGuard,RolesGuard)
  @Roles(UserRole.RIDER)
  findOne(
    @Param('id',ParseIntPipe) id: number,
    @Request() req:{user:{sub:number}}) {
    return this.rideService.findOne(id, req.user.sub);
  }

  @Get('available')
  @UseGuards(JwtAuthGuard,RolesGuard)
  @Roles(UserRole.DRIVER)
  findAvailableRides(@Request() req:{user:{sub:number}}) {
    return this.rideService.findAvailableRides(req.user.sub);
  }

  @Post('accept/:rideId')
  @UseGuards(JwtAuthGuard,RolesGuard)
  @Roles(UserRole.DRIVER)
  acceptRide(
    @Param('rideId',ParseIntPipe) rideId: number,
    @Request() req:{user:{sub:number}}
  ){
    return this.rideService.acceptRide(rideId, req.user.sub);
  }

  @Patch('start/:rideId')
  @UseGuards(JwtAuthGuard,RolesGuard)
  @Roles(UserRole.DRIVER)
  startRide(
    @Param('rideId',ParseIntPipe) rideId: number,
    @Request() req:{user:{sub:number}}
  ){
    return this.rideService.startRide(rideId, req.user.sub);
  }
  
  @Patch('complete/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DRIVER)
  completeRide(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { sub: number } },
  ) {
    return this.rideService.completeRide(id, req.user.sub);
  }

  @Patch('cancel/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RIDER)
  cancelRide(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { sub: number } },
  ) {
    return this.rideService.cancelRide(id, req.user.sub);
  }

  @Patch('releaseRide/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DRIVER)
  releaseRide(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { sub: number } },
  ) {
    return this.rideService.releaseRide(id, req.user.sub);
  }

  @Get('my-active-ride')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DRIVER)
  getMyActiveRide(
    @Request() req: { user: { sub: number } }) {
    return this.rideService.getMyActiveRide(req.user.sub);
    }

  @Get('driver/my-rides')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DRIVER)
  findDriverRides(
    @Request() req: { user: { sub: number } },
    @Query('status', new ParseEnumPipe(RideStatus, { optional: true }))
    status?: RideStatus,
    @Query('page',new DefaultValuePipe(1),new ParseIntPipe({
      errorHttpStatusCode: 400,
    })) 
    page?: number,
    @Query('limit',new DefaultValuePipe(10),new ParseIntPipe({
      errorHttpStatusCode: 400,
    })) 
    limit?: number,)
 {
    return this.rideService.findDriverRides(req.user.sub,status,page,limit);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateRideDto: UpdateRideDto) {
    return this.rideService.update(+id, updateRideDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.rideService.remove(+id);
  }
}
