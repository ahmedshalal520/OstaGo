import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Review } from './entities/review.entity';
import { CreateReviewDto } from './dto/create-review.dto';
import { JobsService } from '../jobs/jobs.service';
import { CustomersService } from '../customers/customers.service';
import { CraftsmenService } from '../craftsmen/craftsmen.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PaginationDto } from '../common/dto/pagination.dto';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewRepo: Repository<Review>,
    private readonly jobsService: JobsService,
    private readonly customersService: CustomersService,
    private readonly craftsmenService: CraftsmenService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(userId: string, dto: CreateReviewDto): Promise<Review> {
    const job = await this.jobsService.findById(dto.jobRequestId);

    // Only completed jobs can be reviewed
    if (job.status !== 'completed') {
      throw new BadRequestException('You can only review completed jobs');
    }

    // Only the customer who owns the job can review
    const customer = await this.customersService.findByUserId(userId);
    if (job.customerId !== customer.id) {
      throw new ForbiddenException('This is not your job');
    }

    // One review per job
    if (job.review) {
      throw new BadRequestException('This job has already been reviewed');
    }

    const craftsmanId = job.assignment?.craftsmanId;
    if (!craftsmanId) {
      throw new BadRequestException('No craftsman assigned to this job');
    }

    const review = this.reviewRepo.create({
      jobRequestId: dto.jobRequestId,
      customerId: customer.id,
      craftsmanId,
      rating: dto.rating,
      comment: dto.comment ?? null,
    });

    const saved = await this.reviewRepo.save(review);

    // Recalculate craftsman rating immediately
    await this.craftsmenService.updateRating(craftsmanId);

    // Notify craftsman
    await this.notificationsService.create({
      userId: job.assignment.craftsman.userId,
      title: 'New Review',
      body: `You received a ${dto.rating}-star review.`,
      type: 'review',
      referenceId: saved.id,
    });

    return saved;
  }

  async findByCraftsman(
    craftsmanId: string,
    pagination: PaginationDto,
  ): Promise<{ data: Review[]; total: number; averageRating: number }> {
    const [data, total] = await this.reviewRepo
      .createQueryBuilder('review')
      .leftJoinAndSelect('review.customer', 'customer')
      .leftJoinAndSelect('customer.user', 'user')
      .where('review.craftsmanId = :craftsmanId', { craftsmanId })
      .orderBy('review.createdAt', 'DESC')
      .skip(pagination.skip)
      .take(pagination.limit)
      .getManyAndCount();

    const avg = await this.reviewRepo
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'avg')
      .where('review.craftsmanId = :craftsmanId', { craftsmanId })
      .getRawOne();

    return {
      data,
      total,
      averageRating: parseFloat(avg?.avg ?? '0'),
    };
  }

  async findByJob(jobRequestId: string): Promise<Review> {
    const review = await this.reviewRepo.findOne({
      where: { jobRequestId },
      relations: ['customer', 'customer.user'],
    });
    if (!review) throw new NotFoundException('Review not found');
    return review;
  }
}