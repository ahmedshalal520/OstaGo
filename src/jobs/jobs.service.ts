import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import {
  JobRequest,
  JobStatus,
  JOB_TRANSITIONS,
} from './entities/job-request.entity';
import { JobAssignment } from './entities/job-assignment.entity';
import { CreateJobDto } from './dto/create-job.dto';
import { UpdateJobStatusDto } from './dto/update-job-status.dto';
import { CustomersService } from '../customers/customers.service';
import { CraftsmenService } from '../craftsmen/craftsmen.service';
import { AddressesService } from '../addresses/addresses.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PaginationDto } from '../common/dto/pagination.dto';

@Injectable()
export class JobsService {
  constructor(
    @InjectRepository(JobRequest)
    private readonly jobRepo: Repository<JobRequest>,
    @InjectRepository(JobAssignment)
    private readonly assignmentRepo: Repository<JobAssignment>,
    private readonly customersService: CustomersService,
    private readonly craftsmenService: CraftsmenService,
    private readonly addressesService: AddressesService,
    private readonly notificationsService: NotificationsService,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Create Job ───────────────────────────────────────────────────────────────

  async create(userId: string, dto: CreateJobDto): Promise<JobRequest> {
    const customer = await this.customersService.findByUserId(userId);
    const address = await this.addressesService.findById(dto.addressId, userId);

    const job = this.jobRepo.create({
      customerId: customer.id,
      addressId: address.id,
      description: dto.description,
      categoryId: dto.categoryId ?? null,
      serviceId: dto.serviceId ?? null,
      urgency: dto.urgency ?? 'normal',
      scheduledTime: dto.scheduledTime ? new Date(dto.scheduledTime) : null,
      preferredDate: dto.preferredDate ?? null,
      totalAmount: dto.totalAmount ?? null,
      status: 'pending',
    });

    const saved = await this.jobRepo.save(job);

    // Auto-broadcast immediately
    await this.broadcast(saved.id, userId);

    return this.findById(saved.id);
  }

  // ─── Broadcast to nearby craftsmen ───────────────────────────────────────────

  async broadcast(jobId: string, userId: string): Promise<void> {
    const job = await this.findById(jobId);

    this.assertTransition(job.status, 'broadcasting');

    // Get job address coordinates
    const address = await this.addressesService.findById(job.addressId);

    if (!address.latitude || !address.longitude) {
      throw new BadRequestException(
        'Job address must have coordinates for dispatch',
      );
    }

    // Find nearby available craftsmen matching the service
    const craftsmen = await this.craftsmenService.findNearby(
      Number(address.latitude),
      Number(address.longitude),
      30, // 30km radius
      job.serviceId ?? undefined,
    );

    if (craftsmen.length === 0) {
      throw new BadRequestException(
        'No available craftsmen found in your area',
      );
    }

    await this.jobRepo.update(jobId, { status: 'broadcasting' });

    // Notify each craftsman
    for (const craftsman of craftsmen) {
      await this.notificationsService.create({
        userId: craftsman.userId,
        title: 'New Job Available',
        body: `A new ${job.category?.name ?? 'job'} request is available near you.`,
        type: 'new_offer',
        referenceId: job.id,
      });
    }
  }

  // ─── Craftsman accepts job ────────────────────────────────────────────────────

  async accept(jobId: string, userId: string): Promise<JobAssignment> {
    const craftsman = await this.craftsmenService.findByUserId(userId);
    const job = await this.findById(jobId);

    this.assertTransition(job.status, 'accepted');

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.update(JobRequest, jobId, {
        status: 'accepted',
      });

      const assignment = queryRunner.manager.create(JobAssignment, {
        jobRequestId: jobId,
        craftsmanId: craftsman.id,
        acceptedAt: new Date(),
      });

      const saved = await queryRunner.manager.save(assignment);

      await this.craftsmenService.updateAvailability(userId, 'busy');

      await queryRunner.commitTransaction();

      // Notify customer
      await this.notificationsService.create({
        userId: job.customer.user.id,
        title: 'Craftsman Accepted',
        body: `Your job request has been accepted. The craftsman is on the way.`,
        type: 'job_status',
        referenceId: job.id,
      });

      return saved;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  // ─── Craftsman rejects job ────────────────────────────────────────────────────

  async reject(
    jobId: string,
    userId: string,
    reason?: string,
  ): Promise<void> {
    const craftsman = await this.craftsmenService.findByUserId(userId);

    const assignment = await this.assignmentRepo.findOne({
      where: { jobRequestId: jobId, craftsmanId: craftsman.id },
    });

    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }

    await this.assignmentRepo.update(assignment.id, {
      rejectedAt: new Date(),
      rejectionReason: reason ?? null,
    });

    // Put job back to broadcasting so another craftsman can accept
    await this.jobRepo.update(jobId, { status: 'broadcasting' });
  }

  // ─── Update job status (craftsman side) ──────────────────────────────────────

  async updateStatus(
    jobId: string,
    userId: string,
    dto: UpdateJobStatusDto,
    userRole: string,
  ): Promise<JobRequest> {
    const job = await this.findById(jobId);

    this.assertTransition(job.status, dto.status);

    // Ownership check
    if (userRole === 'customer') {
      if (job.customer.userId !== userId) {
        throw new ForbiddenException('This is not your job');
      }
      // Customer can only cancel
      if (dto.status !== 'cancelled') {
        throw new ForbiddenException('Customers can only cancel jobs');
      }
    }

    if (userRole === 'craftsman') {
      const craftsman = await this.craftsmenService.findByUserId(userId);
      if (!job.assignment || job.assignment.craftsmanId !== craftsman.id) {
        throw new ForbiddenException('You are not assigned to this job');
      }
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const updateData: Partial<JobRequest> = { status: dto.status };

      if (dto.status === 'cancelled') {
        updateData.cancellationReason = dto.cancellationReason ?? null;
      }

      await queryRunner.manager.update(JobRequest, jobId, updateData);

      // Sync assignment timestamps
      if (job.assignment) {
        const assignmentUpdate: Partial<JobAssignment> = {};

        if (dto.status === 'arrived') {
          assignmentUpdate.arrivedAt = new Date();
        }
        if (dto.status === 'in_progress') {
          assignmentUpdate.startedAt = new Date();
        }
        if (dto.status === 'completed') {
          assignmentUpdate.completedAt = new Date();
          if (assignmentUpdate.startedAt) {
            const ms =
              new Date().getTime() - assignmentUpdate.startedAt.getTime();
            assignmentUpdate.actualDurationMinutes = Math.round(ms / 60000);
          }
          // Free up craftsman
          await this.craftsmenService.updateAvailability(userId, 'available');
        }
        if (dto.status === 'cancelled') {
          await this.craftsmenService.updateAvailability(userId, 'available');
        }

        if (Object.keys(assignmentUpdate).length > 0) {
          await queryRunner.manager.update(
            JobAssignment,
            job.assignment.id,
            assignmentUpdate,
          );
        }
      }

      await queryRunner.commitTransaction();
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }

    // Notify the other party
    await this.notifyStatusChange(job, dto.status, userRole);

    return this.findById(jobId);
  }

  // ─── Queries ──────────────────────────────────────────────────────────────────

  async findById(id: string): Promise<JobRequest> {
    const job = await this.jobRepo.findOne({
      where: { id },
      relations: [
        'customer',
        'customer.user',
        'category',
        'service',
        'address',
        'assignment',
        'assignment.craftsman',
        'assignment.craftsman.user',
        'review',
        'payment',
      ],
    });

    if (!job) throw new NotFoundException('Job not found');
    return job;
  }

  async findMyJobsAsCustomer(
    userId: string,
    pagination: PaginationDto,
    status?: JobStatus,
  ): Promise<{ data: JobRequest[]; total: number }> {
    const customer = await this.customersService.findByUserId(userId);

    const query = this.jobRepo
      .createQueryBuilder('job')
      .leftJoinAndSelect('job.category', 'category')
      .leftJoinAndSelect('job.service', 'service')
      .leftJoinAndSelect('job.address', 'address')
      .leftJoinAndSelect('job.assignment', 'assignment')
      .leftJoinAndSelect('assignment.craftsman', 'craftsman')
      .leftJoinAndSelect('craftsman.user', 'craftsmanUser')
      .where('job.customerId = :customerId', { customerId: customer.id });

    if (status) {
      query.andWhere('job.status = :status', { status });
    }

    const [data, total] = await query
      .orderBy('job.createdAt', 'DESC')
      .skip(pagination.skip)
      .take(pagination.limit)
      .getManyAndCount();

    return { data, total };
  }

  async findMyJobsAsCraftsman(
    userId: string,
    pagination: PaginationDto,
    status?: JobStatus,
  ): Promise<{ data: JobRequest[]; total: number }> {
    const craftsman = await this.craftsmenService.findByUserId(userId);

    const query = this.jobRepo
      .createQueryBuilder('job')
      .innerJoinAndSelect('job.assignment', 'assignment')
      .leftJoinAndSelect('job.category', 'category')
      .leftJoinAndSelect('job.service', 'service')
      .leftJoinAndSelect('job.address', 'address')
      .leftJoinAndSelect('job.customer', 'customer')
      .leftJoinAndSelect('customer.user', 'customerUser')
      .where('assignment.craftsmanId = :craftsmanId', {
        craftsmanId: craftsman.id,
      });

    if (status) {
      query.andWhere('job.status = :status', { status });
    }

    const [data, total] = await query
      .orderBy('job.createdAt', 'DESC')
      .skip(pagination.skip)
      .take(pagination.limit)
      .getManyAndCount();

    return { data, total };
  }

  async findBroadcasting(
    userId: string,
    lat: number,
    lng: number,
  ): Promise<JobRequest[]> {
    // Craftsman polls for jobs being broadcast near them
    const craftsman = await this.craftsmenService.findByUserId(userId);

    return this.jobRepo
      .createQueryBuilder('job')
      .leftJoinAndSelect('job.category', 'category')
      .leftJoinAndSelect('job.service', 'service')
      .leftJoinAndSelect('job.address', 'address')
      .where('job.status = :status', { status: 'broadcasting' })
      .andWhere(
        `ST_DWithin(
          address.location,
          ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
          :radius
        )`,
        { lat, lng, radius: craftsman.maxDistanceKm * 1000 },
      )
      .orderBy('job.urgency', 'DESC')
      .addOrderBy('job.createdAt', 'ASC')
      .getMany();
  }

  // ─── State machine guard ──────────────────────────────────────────────────────

  private assertTransition(current: JobStatus, next: JobStatus): void {
    const allowed = JOB_TRANSITIONS[current];
    if (!allowed.includes(next)) {
      throw new BadRequestException(
        `Cannot transition job from '${current}' to '${next}'`,
      );
    }
  }

  // ─── Notification helper ──────────────────────────────────────────────────────

  private async notifyStatusChange(
    job: JobRequest,
    newStatus: JobStatus,
    actorRole: string,
  ): Promise<void> {
    const statusMessages: Partial<Record<JobStatus, string>> = {
      on_the_way: 'The craftsman is on the way to your location.',
      arrived: 'The craftsman has arrived.',
      in_progress: 'Work has started on your job.',
      completed: 'Your job has been completed.',
      cancelled: 'The job has been cancelled.',
    };

    const message = statusMessages[newStatus];
    if (!message) return;

    // Notify the other party
    const targetUserId =
      actorRole === 'craftsman'
        ? job.customer?.user?.id
        : job.assignment?.craftsman?.user?.id;

    if (targetUserId) {
      await this.notificationsService.create({
        userId: targetUserId,
        title: 'Job Update',
        body: message,
        type: 'job_status',
        referenceId: job.id,
      });
    }
  }
}