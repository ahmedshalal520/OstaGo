import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { validationSchema } from './config/validation.schema';
import { DatabaseModule } from './database/database.module';
import { UsersModule } from './users/users.module';
import { CustomersModule } from './customers/customers.module';
import { CraftsmenModule } from './craftsmen/craftsmen.module';
import { AuthModule } from './auth/auth.module';
import { AddressesModule } from './addresses/addresses.module';
import { ServiceCatalogModule } from './service-catalog/service-catalog.module';
import { JobsModule } from './jobs/jobs.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ReviewsModule } from './reviews/reviews.module';
import { PaymentsModule } from './payments/payments.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema,
    }),
    DatabaseModule,
    UsersModule,
    CustomersModule,
    CraftsmenModule,
    AuthModule,
    AddressesModule,
    ServiceCatalogModule,
    JobsModule,
    NotificationsModule,
    ReviewsModule,
    PaymentsModule,
  ],
})
export class AppModule {}