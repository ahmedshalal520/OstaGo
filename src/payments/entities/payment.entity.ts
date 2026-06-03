import { Column, Entity, OneToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { JobRequest } from '../../jobs/entities/job-request.entity';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type PaymentMethod = 'card' | 'cash' | 'wallet' | 'online';

@Entity('payments')
export class Payment extends BaseEntity {
  @OneToOne(() => JobRequest, (job) => job.payment)
  @JoinColumn()
  jobRequest: JobRequest;

  @Column()
  jobRequestId: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @Column({ type: 'varchar', default: 'pending' })
  status: PaymentStatus;

  @Column({ type: 'varchar' })
  method: PaymentMethod;

  @Column({ nullable: true })
  transactionReference: string;

  @Column({ nullable: true, type: 'timestamp' })
  paidAt: Date;

  @Column({ nullable: true, type: 'timestamp' })
  refundedAt: Date;
}