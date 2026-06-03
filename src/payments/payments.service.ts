import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Payment } from './entities/payment.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { JobsService } from '../jobs/jobs.service';
import { CustomersService } from '../customers/customers.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,
    private readonly jobsService: JobsService,
    private readonly customersService: CustomersService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(userId: string, dto: CreatePaymentDto): Promise<Payment> {
    const job = await this.jobsService.findById(dto.jobRequestId);

    // Only completed jobs can be paid
    if (job.status !== 'completed') {
      throw new BadRequestException('Job must be completed before payment');
    }

    // Only the customer who owns the job
    const customer = await this.customersService.findByUserId(userId);
    if (job.customerId !== customer.id) {
      throw new ForbiddenException('This is not your job');
    }

    // One payment per job
    if (job.payment) {
      throw new BadRequestException('This job has already been paid');
    }

    const payment = this.paymentRepo.create({
      jobRequestId: dto.jobRequestId,
      amount: dto.amount,
      method: dto.method,
      transactionReference: dto.transactionReference ?? null,
      status: dto.method === 'cash' ? 'paid' : 'pending',
      paidAt: dto.method === 'cash' ? new Date() : null,
    });

    const saved = await this.paymentRepo.save(payment);

    // Notify craftsman
    await this.notificationsService.create({
      userId: job.assignment.craftsman.userId,
      title: 'Payment Received',
      body: `Payment of ${dto.amount} has been processed for your job.`,
      type: 'payment',
      referenceId: saved.id,
    });

    return saved;
  }

  async findByJob(jobRequestId: string): Promise<Payment> {
    const payment = await this.paymentRepo.findOne({
      where: { jobRequestId },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    return payment;
  }

  async confirm(paymentId: string): Promise<Payment> {
    const payment = await this.paymentRepo.findOne({
      where: { id: paymentId },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status === 'paid') {
      throw new BadRequestException('Payment already confirmed');
    }

    await this.paymentRepo.update(paymentId, {
      status: 'paid',
      paidAt: new Date(),
    });

    return this.paymentRepo.findOne({ where: { id: paymentId } });
  }

  async refund(paymentId: string): Promise<Payment> {
    const payment = await this.paymentRepo.findOne({
      where: { id: paymentId },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status !== 'paid') {
      throw new BadRequestException('Only paid payments can be refunded');
    }

    await this.paymentRepo.update(paymentId, {
      status: 'refunded',
      refundedAt: new Date(),
    });

    return this.paymentRepo.findOne({ where: { id: paymentId } });
  }
}