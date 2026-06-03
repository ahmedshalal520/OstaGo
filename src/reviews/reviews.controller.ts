import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { PaginationDto } from '../common/dto/pagination.dto';

@UseGuards(JwtAuthGuard)
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles('customer')
  create(@CurrentUser() user: User, @Body() dto: CreateReviewDto) {
    return this.reviewsService.create(user.id, dto);
  }

  @Get('craftsman/:craftsmanId')
  findByCraftsman(
    @Param('craftsmanId', ParseUUIDPipe) craftsmanId: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.reviewsService.findByCraftsman(craftsmanId, pagination);
  }

  @Get('job/:jobId')
  findByJob(@Param('jobId', ParseUUIDPipe) jobId: string) {
    return this.reviewsService.findByJob(jobId);
  }
}