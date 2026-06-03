import { Entity, OneToOne, JoinColumn, OneToMany, Column } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../users/entities/user.entity';
import { Address } from '../../addresses/entities/address.entity';
import { JobRequest } from '../../jobs/entities/job-request.entity';
import { Review } from '../../reviews/entities/review.entity';

@Entity('customers')
export class Customer extends BaseEntity {
  @OneToOne(() => User, (user) => user.customer, { onDelete: 'CASCADE' })
  @JoinColumn()
  user: User;

  @Column({ nullable: true })
  userId: string;

  @Column({ nullable: true })
  defaultAddressId: string;

  @OneToMany(() => Address, (address) => address.user)
  addresses: Address[];

  @OneToMany(() => JobRequest, (job) => job.customer)
  jobRequests: JobRequest[];

  @OneToMany(() => Review, (review) => review.customer)
  reviews: Review[];
}