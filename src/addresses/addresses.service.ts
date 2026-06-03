import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Address } from './entities/address.entity';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';
import { CustomersService } from '../customers/customers.service';

@Injectable()
export class AddressesService {
  constructor(
    @InjectRepository(Address)
    private readonly addressRepo: Repository<Address>,
    private readonly customersService: CustomersService,
    private readonly dataSource: DataSource,
  ) {}

  async create(userId: string, dto: CreateAddressDto): Promise<Address> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // If this is set as default, unset all others first
      if (dto.isDefault) {
        await queryRunner.manager.update(
          Address,
          { userId },
          { isDefault: false },
        );
      }

      const address = queryRunner.manager.create(Address, {
        ...dto,
        userId,
      });

      // If lat/lng provided, also set the PostGIS geography column
      if (dto.latitude && dto.longitude) {
        const saved = await queryRunner.manager.save(address);
        await queryRunner.manager.query(
          `UPDATE addresses
           SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)
           WHERE id = $3`,
          [dto.longitude, dto.latitude, saved.id],
        );
        await queryRunner.commitTransaction();
        return this.findById(saved.id, userId);
      }

      const saved = await queryRunner.manager.save(address);
      await queryRunner.commitTransaction();

      // If first address, set as customer default
      const allAddresses = await this.findAllByUser(userId);
      if (allAddresses.length === 1) {
        await this.customersService.setDefaultAddress(userId, saved.id);
      }

      return saved;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async findAllByUser(userId: string): Promise<Address[]> {
    return this.addressRepo.find({
      where: { userId },
      order: { isDefault: 'DESC', createdAt: 'DESC' },
    });
  }

  async findById(id: string, userId?: string): Promise<Address> {
    const address = await this.addressRepo.findOne({ where: { id } });

    if (!address) throw new NotFoundException('Address not found');

    if (userId && address.userId !== userId) {
      throw new ForbiddenException('This address does not belong to you');
    }

    return address;
  }

  async update(
    id: string,
    userId: string,
    dto: UpdateAddressDto,
  ): Promise<Address> {
    const address = await this.findById(id, userId);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // If setting as default, unset all others
      if (dto.isDefault) {
        await queryRunner.manager.update(
          Address,
          { userId },
          { isDefault: false },
        );
      }

      Object.assign(address, dto);
      const saved = await queryRunner.manager.save(address);

      // Update PostGIS point if coordinates changed
      if (dto.latitude && dto.longitude) {
        await queryRunner.manager.query(
          `UPDATE addresses
           SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)
           WHERE id = $3`,
          [dto.longitude, dto.latitude, saved.id],
        );
      }

      await queryRunner.commitTransaction();
      return this.findById(saved.id, userId);
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async setDefault(id: string, userId: string): Promise<void> {
    await this.findById(id, userId); // ensure ownership

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.update(
        Address,
        { userId },
        { isDefault: false },
      );
      await queryRunner.manager.update(Address, { id }, { isDefault: true });
      await this.customersService.setDefaultAddress(userId, id);
      await queryRunner.commitTransaction();
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async delete(id: string, userId: string): Promise<void> {
    const address = await this.findById(id, userId);

    if (address.isDefault) {
      // Promote the next most recent address to default
      const others = await this.addressRepo.find({
        where: { userId },
        order: { createdAt: 'DESC' },
      });

      const next = others.find((a) => a.id !== id);
      if (next) {
        await this.addressRepo.update(next.id, { isDefault: true });
        await this.customersService.setDefaultAddress(userId, next.id);
      }
    }

    await this.addressRepo.softDelete(id);
  }
}