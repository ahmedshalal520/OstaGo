import {
  IsString,
  IsOptional,
  IsUUID,
  IsIn,
  IsDateString,
  IsNumber,
  Min,
  MinLength,
} from 'class-validator';
import { JobUrgency } from '../entities/job-request.entity';

export class CreateJobDto {
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @IsString()
  @MinLength(10)
  description: string;

  @IsUUID()
  addressId: string;

  @IsOptional()
  @IsIn(['normal', 'urgent', 'emergency'])
  urgency?: JobUrgency;

  @IsOptional()
  @IsDateString()
  scheduledTime?: string;

  @IsOptional()
  @IsDateString()
  preferredDate?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalAmount?: number;
}