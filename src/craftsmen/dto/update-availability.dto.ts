import { IsIn } from 'class-validator';
import { AvailabilityStatus } from '../entities/craftsman.entity';

export class UpdateAvailabilityDto {
  @IsIn(['available', 'busy', 'offline'])
  status: AvailabilityStatus;
}