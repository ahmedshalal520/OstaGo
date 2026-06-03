import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  Query,
} from '@nestjs/common';
import { CraftsmenService } from './craftsmen.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { UpdateCraftsmanDto } from './dto/update-craftsman.dto';
import { UpdateLocationDto } from './dto/update-location.dto';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('craftsmen')
export class CraftsmenController {
  constructor(private readonly craftsmenService: CraftsmenService) {}

  @Get('me')
  @Roles('craftsman')
  getMyProfile(@CurrentUser() user: User) {
    return this.craftsmenService.findByUserId(user.id);
  }

  @Patch('me')
  @Roles('craftsman')
  updateProfile(
    @CurrentUser() user: User,
    @Body() dto: UpdateCraftsmanDto,
  ) {
    return this.craftsmenService.updateProfile(user.id, dto);
  }

  @Patch('me/availability')
  @Roles('craftsman')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateAvailability(
    @CurrentUser() user: User,
    @Body() dto: UpdateAvailabilityDto,
  ) {
    return this.craftsmenService.updateAvailability(user.id, dto.status);
  }

  @Patch('me/location')
  @Roles('craftsman')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateLocation(
    @CurrentUser() user: User,
    @Body() dto: UpdateLocationDto,
  ) {
    return this.craftsmenService.updateLocation(user.id, dto.lat, dto.lng);
  }

  @Post('me/services/:serviceId')
  @Roles('craftsman')
  @HttpCode(HttpStatus.NO_CONTENT)
  addService(
    @CurrentUser() user: User,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
  ) {
    return this.craftsmenService.assignService(user.id, serviceId);
  }

  @Delete('me/services/:serviceId')
  @Roles('craftsman')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeService(
    @CurrentUser() user: User,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
  ) {
    return this.craftsmenService.removeService(user.id, serviceId);
  }

  @Get('nearby')
  findNearby(
    @Query('lat') lat: string,
    @Query('lng') lng: string,
    @Query('radius') radius: string,
    @Query('serviceId') serviceId?: string,
  ) {
    return this.craftsmenService.findNearby(
      parseFloat(lat),
      parseFloat(lng),
      parseFloat(radius) || 30,
      serviceId,
    );
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.craftsmenService.findById(id);
  }
}