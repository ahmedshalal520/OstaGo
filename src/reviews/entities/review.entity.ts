import { Column, Entity, OneToOne, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { JobRequest } from '../../jobs/entities/job-request.entity';
import { Customer } from '../../customers/entities/customer.entity';
import { Craftsman } from '../../craftsmen/entities/craftsman.entity';

@Entity('reviews')
export class Review extends BaseEntity {
  @OneToOne(() => JobRequest, (job) => job.review)
  @JoinColumn()
  jobRequest: JobRequest;

  @Column()
  jobRequestId: string;

  @ManyToOne(() => Customer, (customer) => customer.reviews)
  @JoinColumn()
  customer: Customer;

  @Column()
  customerId: string;

  @ManyToOne(() => Craftsman, (craftsman) => craftsman.reviews)
  @JoinColumn()
  craftsman: Craftsman;

  @Column()
  craftsmanId: string;

  @Column({ type: 'smallint' })
  rating: number;

  @Column({ type: 'text', nullable: true })
  comment: string;
}