import {
  Column,
  Entity,
  ManyToOne,
  JoinColumn,
  OneToOne,
  OneToMany,
} from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Customer } from '../../customers/entities/customer.entity';
import { Address } from '../../addresses/entities/address.entity';
import { Category } from '../../service-catalog/categories/entities/category.entity';
import { Service } from '../../service-catalog/services/entities/service.entity';
import { JobAssignment } from './job-assignment.entity';
import { Review } from '../../reviews/entities/review.entity';
import { Payment } from '../../payments/entities/payment.entity';

export type JobStatus =
  | 'pending'
  | 'broadcasting'
  | 'accepted'
  | 'on_the_way'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'rejected';

export type JobUrgency = 'normal' | 'urgent' | 'emergency';

// Valid state transitions — nothing moves outside this map
export const JOB_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  pending:      ['broadcasting', 'cancelled'],
  broadcasting: ['accepted', 'cancelled'],
  accepted:     ['on_the_way', 'cancelled'],
  on_the_way:   ['arrived', 'cancelled'],
  arrived:      ['in_progress'],
  in_progress:  ['completed'],
  completed:    [],
  cancelled:    [],
  rejected:     [],
};

@Entity('job_requests')
export class JobRequest extends BaseEntity {
  @ManyToOne(() => Customer, (customer) => customer.jobRequests)
  @JoinColumn()
  customer: Customer;

  @Column()
  customerId: string;

  @ManyToOne(() => Category, { nullable: true })
  @JoinColumn()
  category: Category;

  @Column({ nullable: true })
  categoryId: string;

  @ManyToOne(() => Service, { nullable: true })
  @JoinColumn()
  service: Service;

  @Column({ nullable: true })
  serviceId: string;

  @Column({ type: 'text' })
  description: string;

  @ManyToOne(() => Address)
  @JoinColumn()
  address: Address;

  @Column()
  addressId: string;

  @Column({ type: 'varchar', default: 'pending' })
  status: JobStatus;

  @Column({ nullable: true, type: 'timestamp' })
  scheduledTime: Date;

  @Column({ nullable: true, type: 'date' })
  preferredDate: string;

  @Column({ type: 'varchar', default: 'normal' })
  urgency: JobUrgency;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  totalAmount: number;

  @Column({ nullable: true })
  estimatedDurationMinutes: number;

  @Column({ nullable: true, type: 'text' })
  cancellationReason: string;

  @OneToOne(() => JobAssignment, (assignment) => assignment.jobRequest)
  assignment: JobAssignment;

  @OneToOne(() => Review, (review) => review.jobRequest)
  review: Review;

  @OneToOne(() => Payment, (payment) => payment.jobRequest)
  payment: Payment;
}