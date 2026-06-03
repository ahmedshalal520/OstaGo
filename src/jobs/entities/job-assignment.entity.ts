import { Column, Entity, OneToOne, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { JobRequest } from './job-request.entity';
import { Craftsman } from '../../craftsmen/entities/craftsman.entity';

@Entity('job_assignments')
export class JobAssignment extends BaseEntity {
  @OneToOne(() => JobRequest, (job) => job.assignment, {
    onDelete: 'CASCADE',
  })
  @JoinColumn()
  jobRequest: JobRequest;

  @Column()
  jobRequestId: string;

  @ManyToOne(() => Craftsman, (craftsman) => craftsman.jobAssignments)
  @JoinColumn()
  craftsman: Craftsman;

  @Column()
  craftsmanId: string;

  @Column({ nullable: true, type: 'timestamp' })
  acceptedAt: Date;

  @Column({ nullable: true, type: 'timestamp' })
  rejectedAt: Date;

  @Column({ nullable: true, type: 'text' })
  rejectionReason: string;

  @Column({ nullable: true, type: 'timestamp' })
  arrivedAt: Date;

  @Column({ nullable: true, type: 'timestamp' })
  startedAt: Date;

  @Column({ nullable: true, type: 'timestamp' })
  completedAt: Date;

  @Column({ nullable: true })
  actualDurationMinutes: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  finalAmount: number;
}