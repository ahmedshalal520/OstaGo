import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JobsService } from './jobs.service';
import { CreateJobDto } from './dto/create-job.dto';
import { UpdateJobStatusDto } from './dto/update-job-status.dto';
import { AssignCraftsmanDto } from './dto/assign-craftsman.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { PaginationDto } from '../common/dto/pagination.dto';
import { JobStatus } from './entities/job-request.entity';

@UseGuards(JwtAuthGuard)
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  // ─── Customer ─────────────────────────────────────────────────────────────────

  @Post()
  @UseGuards(RolesGuard)
  @Roles('customer')
  create(
    @CurrentUser() user: User,
    @Body() dto: CreateJobDto,
  ) {
    return this.jobsService.create(user.id, dto);
  }

  @Get('my')
  getMyJobs(
    @CurrentUser() user: User,
    @Query() pagination: PaginationDto,
    @Query('status') status?: JobStatus,
  ) {
    if (user.role === 'customer') {
      return this.jobsService.findMyJobsAsCustomer(user.id, pagination, status);
    }
    return this.jobsService.findMyJobsAsCraftsman(user.id, pagination, status);
  }

  // ─── Craftsman ────────────────────────────────────────────────────────────────

  @Get('broadcasting')
  @UseGuards(RolesGuard)
  @Roles('craftsman')
  getBroadcasting(
    @CurrentUser() user: User,
    @Query('lat') lat: string,
    @Query('lng') lng: string,
  ) {
    return this.jobsService.findBroadcasting(
      user.id,
      parseFloat(lat),
      parseFloat(lng),
    );
  }

  @Post(':id/accept')
  @UseGuards(RolesGuard)
  @Roles('craftsman')
  @HttpCode(HttpStatus.OK)
  accept(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.jobsService.accept(id, user.id);
  }

  @Post(':id/reject')
  @UseGuards(RolesGuard)
  @Roles('craftsman')
  @HttpCode(HttpStatus.OK)
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @Body('reason') reason?: string,
  ) {
    return this.jobsService.reject(id, user.id, reason);
  }

  // ─── Shared ───────────────────────────────────────────────────────────────────

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.jobsService.findById(id);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @Body() dto: UpdateJobStatusDto,
  ) {
    return this.jobsService.updateStatus(id, user.id, dto, user.role);
  }
}