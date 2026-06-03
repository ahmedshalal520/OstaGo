import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Service } from './entities/service.entity';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

@Injectable()
export class ServicesService {
  constructor(
    @InjectRepository(Service)
    private readonly serviceRepo: Repository<Service>,
  ) {}

  async create(dto: CreateServiceDto): Promise<Service> {
    const exists = await this.serviceRepo.findOne({
      where: [{ name: dto.name }, { slug: dto.slug }],
    });
    if (exists) throw new ConflictException('Service name or slug already exists');

    const service = this.serviceRepo.create(dto);
    return this.serviceRepo.save(service);
  }

  async findAll(categoryId?: string, activeOnly = true): Promise<Service[]> {
    const query = this.serviceRepo
      .createQueryBuilder('service')
      .leftJoinAndSelect('service.category', 'category');

    if (activeOnly) {
      query.andWhere('service.isActive = true');
    }

    if (categoryId) {
      query.andWhere('service.categoryId = :categoryId', { categoryId });
    }

    return query.orderBy('service.name', 'ASC').getMany();
  }

  async findById(id: string): Promise<Service> {
    const service = await this.serviceRepo.findOne({
      where: { id },
      relations: ['category'],
    });
    if (!service) throw new NotFoundException('Service not found');
    return service;
  }

  async findBySlug(slug: string): Promise<Service> {
    const service = await this.serviceRepo.findOne({
      where: { slug },
      relations: ['category'],
    });
    if (!service) throw new NotFoundException('Service not found');
    return service;
  }

  async findByCategory(categoryId: string): Promise<Service[]> {
    return this.serviceRepo.find({
      where: { categoryId, isActive: true },
      relations: ['category'],
      order: { name: 'ASC' },
    });
  }

  async update(id: string, dto: UpdateServiceDto): Promise<Service> {
    const service = await this.findById(id);
    Object.assign(service, dto);
    return this.serviceRepo.save(service);
  }

  async remove(id: string): Promise<void> {
    const service = await this.findById(id);
    await this.serviceRepo.softDelete(service.id);
  }
}