import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';

@UseGuards(JwtAuthGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles('customer')
  create(@CurrentUser() user: User, @Body() dto: CreatePaymentDto) {
    return this.paymentsService.create(user.id, dto);
  }

  @Get('job/:jobId')
  findByJob(@Param('jobId', ParseUUIDPipe) jobId: string) {
    return this.paymentsService.findByJob(jobId);
  }

  @Patch(':id/confirm')
  @UseGuards(RolesGuard)
  @Roles('admin')
  confirm(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentsService.confirm(id);
  }

  @Patch(':id/refund')
  @UseGuards(RolesGuard)
  @Roles('admin')
  refund(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentsService.refund(id);
  }
}