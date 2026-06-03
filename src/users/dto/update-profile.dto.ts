import {
  IsOptional,
  IsString,
  IsPhoneNumber,
  MaxLength,
  IsUrl,
  IsIn,
} from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsPhoneNumber()
  phone?: string;

  @IsOptional()
  @IsIn(['en', 'ar'])
  language?: string;

  @IsOptional()
  @IsUrl()
  avatarUrl?: string;
}