import {
  IsOptional,
  IsString,
  IsNumber,
  Min,
  Max,
  MaxLength,
  IsUrl,
} from 'class-validator';

export class UpdateCraftsmanDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(60)
  experienceYears?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(200)
  maxDistanceKm?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  hourlyRate?: number;

  @IsOptional()
  @IsUrl()
  idCardUrl?: string;

  @IsOptional()
  @IsUrl()
  profilePhotoUrl?: string;
}