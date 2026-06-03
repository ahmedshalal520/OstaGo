import {
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsIn,
  IsUUID,
  MaxLength,
  Min,
  Matches,
} from 'class-validator';
import { PricingUnit } from '../entities/service.entity';

export class CreateServiceDto {
  @IsUUID()
  categoryId: string;

  @IsString()
  @MaxLength(150)
  name: string;

  @IsString()
  @MaxLength(150)
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Slug must be lowercase letters, numbers, and hyphens only',
  })
  slug: string;

  @IsNumber()
  @Min(0)
  basePrice: number;

  @IsOptional()
  @IsIn(['fixed', 'hourly', 'per_sqft'])
  unit?: PricingUnit;

  @IsOptional()
  @IsNumber()
  @Min(1)
  estimatedDurationMinutes?: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}