import { IsString, IsOptional, IsIn, IsUUID } from 'class-validator';
import { NotificationType } from '../entities/notification.entity';

export class CreateNotificationDto {
  @IsUUID()
  userId: string;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  body?: string;

  @IsIn(['job_status', 'new_offer', 'review', 'payment', 'system'])
  type: NotificationType;

  @IsOptional()
  @IsString()
  referenceId?: string;
}