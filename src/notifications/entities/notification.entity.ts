import { Column, Entity, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../users/entities/user.entity';

export type NotificationType =
  | 'job_status'
  | 'new_offer'
  | 'review'
  | 'payment'
  | 'system';

@Entity('notifications')
export class Notification extends BaseEntity {
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn()
  user: User;

  @Column()
  userId: string;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  body: string;

  @Column({ type: 'varchar' })
  type: NotificationType;

  @Column({ nullable: true })
  referenceId: string;

  @Column({ default: false })
  isRead: boolean;
}