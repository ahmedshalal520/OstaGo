import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Customer } from './entities/customer.entity';

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer)
    private readonly customerRepo: Repository<Customer>,
  ) {}

  async create(userId: string): Promise<Customer> {
    const customer = this.customerRepo.create({ userId });
    return this.customerRepo.save(customer);
  }

  async findByUserId(userId: string): Promise<Customer> {
    const customer = await this.customerRepo.findOne({
      where: { userId },
      relations: ['user'],
    });
    if (!customer) throw new NotFoundException('Customer profile not found');
    return customer;
  }

  async findById(id: string): Promise<Customer> {
    const customer = await this.customerRepo.findOne({
      where: { id },
      relations: ['user'],
    });
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  async setDefaultAddress(userId: string, addressId: string): Promise<void> {
    const customer = await this.findByUserId(userId);
    customer.defaultAddressId = addressId;
    await this.customerRepo.save(customer);
  }
}