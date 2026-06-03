import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from './categories/entities/category.entity';
import { Service } from './services/entities/service.entity';
import { CategoriesService } from './categories/categories.service';
import { ServicesService } from './services/services.service';
import { CategoriesController } from './categories/categories.controller';
import { ServicesController } from './services/services.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Category, Service])],
  providers: [CategoriesService, ServicesService],
  controllers: [CategoriesController, ServicesController],
  exports: [CategoriesService, ServicesService],
})
export class ServiceCatalogModule {}