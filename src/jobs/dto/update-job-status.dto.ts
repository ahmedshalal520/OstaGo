import { IsIn, IsOptional, IsString } from 'class-validator';
import { JobStatus } from '../entities/job-request.entity';

export class UpdateJobStatusDto {
  @IsIn([
    'broadcasting',
    'accepted',
    'on_the_way',
    'arrived',
    'in_progress',
    'completed',
    'cancelled',
  ])
  status: JobStatus;

  @IsOptional()
  @IsString()
  cancellationReason?: string;

  @IsOptional()
  @IsString()
  rejectionReason?: string;
}