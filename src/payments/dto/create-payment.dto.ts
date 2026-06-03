import { IsUUID, IsNumber, IsIn, IsOptional, IsString, Min } from 'class-validator';
import { PaymentMethod } from '../entities/payment.entity';

export class CreatePaymentDto {
  @IsUUID()
  jobRequestId: string;

  @IsNumber()
  @Min(0)
  amount: number;

  @IsIn(['card', 'cash', 'wallet', 'online'])
  method: PaymentMethod;

  @IsOptional()
  @IsString()
  transactionReference?: string;
}