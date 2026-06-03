import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobRequest } from './entities/job-request.entity';
import { JobAssignment } from './entities/job-assignment.entity';
import { JobsService } from './jobs.service';
import { JobsController } from './jobs.controller';
import { CustomersModule } from '../customers/customers.module';
import { CraftsmenModule } from '../craftsmen/craftsmen.module';
import { AddressesModule } from '../addresses/addresses.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([JobRequest, JobAssignment]),
    CustomersModule,
    CraftsmenModule,
    AddressesModule,
    NotificationsModule,
  ],
  providers: [JobsService],
  controllers: [JobsController],
  exports: [JobsService],
})
export class JobsModule {}