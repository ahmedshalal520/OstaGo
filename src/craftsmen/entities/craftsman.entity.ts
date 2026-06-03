import {
  Entity,
  OneToOne,
  JoinColumn,
  Column,
  OneToMany,
  ManyToMany,
  JoinTable,
} from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../users/entities/user.entity';
import { JobAssignment } from '../../jobs/entities/job-assignment.entity';
import { Review } from '../../reviews/entities/review.entity';
import { Service } from '../../service-catalog/services/entities/service.entity';

export type AvailabilityStatus = 'available' | 'busy' | 'offline';

@Entity('craftsmen')
export class Craftsman extends BaseEntity {
  @OneToOne(() => User, (user) => user.craftsman, { onDelete: 'CASCADE' })
  @JoinColumn()
  user: User;

  @Column({ nullable: true })
  userId: string;

  @Column({ nullable: true, type: 'text' })
  bio: string;

  @Column({ type: 'smallint', default: 0 })
  experienceYears: number;

  @Column({ type: 'decimal', precision: 3, scale: 2, default: 0 })
  rating: number;

  @Column({ default: 0 })
  totalReviews: number;

  @Column({ default: false })
  isVerified: boolean;

  @Column({ nullable: true, type: 'timestamp' })
  verificationDate: Date;

  @Column({ nullable: true })
  idCardUrl: string;

  @Column({ nullable: true })
  profilePhotoUrl: string;

  // PostGIS point — stored as WKT string, queried via ST_DWithin
  @Column({
    type: 'geography',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  currentLocation: string;

  @Column({ type: 'varchar', default: 'offline' })
  availabilityStatus: AvailabilityStatus;

  @Column({ type: 'smallint', default: 50 })
  maxDistanceKm: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  hourlyRate: number;

  @ManyToMany(() => Service, (service) => service.craftsmen)
  @JoinTable({
    name: 'craftsman_services',
    joinColumn: { name: 'craftsman_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'service_id', referencedColumnName: 'id' },
  })
  services: Service[];

  @OneToMany(() => JobAssignment, (assignment) => assignment.craftsman)
  jobAssignments: JobAssignment[];

  @OneToMany(() => Review, (review) => review.craftsman)
  reviews: Review[];
}