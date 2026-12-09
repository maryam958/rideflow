import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { Driver } from '../../driver/entities/driver.entity';

export enum RideStatus {
    REQUESTED = 'requested',
    ACCEPTED = 'accepted',
    ONGOING = 'ongoing',
    COMPLETED = 'completed',
    CANCELLED = 'cancelled',
}

@Entity('rides')
export class Ride {
    @PrimaryGeneratedColumn()
    id: number;
    
    @Column('decimal', { precision: 9, scale: 6 })
    pickupLat: number;

    @Column('decimal', { precision: 9, scale: 6 })
    pickupLng: number;

    @Column('decimal', { precision: 9, scale: 6 })
    dropoffLat: number;

    @Column('decimal', { precision: 9, scale: 6 })
    dropoffLng: number;


    @Column({ type: 'enum', enum: RideStatus, default: RideStatus.REQUESTED })
    status: RideStatus;

    @ManyToOne(() => User, {nullable: false})
    rider: User;

    @ManyToOne(() => Driver, { nullable: true })
    driver: Driver | null;

    @Column('decimal', { precision: 10, scale: 2 })
    distanceKm: number;

    @Column('decimal', { precision: 10, scale: 2 })
    price: number;

    @CreateDateColumn()
    createdAt: Date;



}
