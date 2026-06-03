import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Craftsman, AvailabilityStatus } from './entities/craftsman.entity';
import { UpdateCraftsmanDto } from './dto/update-craftsman.dto';

@Injectable()
export class CraftsmenService {
  constructor(
    @InjectRepository(Craftsman)
    private readonly craftsmanRepo: Repository<Craftsman>,
  ) {}

  async create(userId: string): Promise<Craftsman> {
    const craftsman = this.craftsmanRepo.create({
      userId,
      availabilityStatus: 'offline',
    });
    return this.craftsmanRepo.save(craftsman);
  }

  async findByUserId(userId: string): Promise<Craftsman> {
    const craftsman = await this.craftsmanRepo.findOne({
      where: { userId },
      relations: ['user', 'services'],
    });
    if (!craftsman) throw new NotFoundException('Craftsman profile not found');
    return craftsman;
  }

  async findById(id: string): Promise<Craftsman> {
    const craftsman = await this.craftsmanRepo.findOne({
      where: { id },
      relations: ['user', 'services'],
    });
    if (!craftsman) throw new NotFoundException('Craftsman not found');
    return craftsman;
  }

  async updateProfile(
    userId: string,
    dto: UpdateCraftsmanDto,
  ): Promise<Craftsman> {
    const craftsman = await this.findByUserId(userId);
    Object.assign(craftsman, dto);
    return this.craftsmanRepo.save(craftsman);
  }

  async updateAvailability(
    userId: string,
    status: AvailabilityStatus,
  ): Promise<void> {
    const craftsman = await this.findByUserId(userId);
    await this.craftsmanRepo.update(craftsman.id, {
      availabilityStatus: status,
    });
  }

  async updateLocation(
    userId: string,
    lat: number,
    lng: number,
  ): Promise<void> {
    const craftsman = await this.findByUserId(userId);
    // Store as GeoJSON point, PostGIS handles the rest
    await this.craftsmanRepo.query(
      `UPDATE craftsmen
       SET current_location = ST_SetSRID(ST_MakePoint($1, $2), 4326)
       WHERE id = $3`,
      [lng, lat, craftsman.id],
    );
  }

  async findNearby(
    lat: number,
    lng: number,
    radiusKm: number,
    serviceId?: string,
  ): Promise<Craftsman[]> {
    const query = this.craftsmanRepo
      .createQueryBuilder('craftsman')
      .innerJoinAndSelect('craftsman.user', 'user')
      .leftJoinAndSelect('craftsman.services', 'service')
      .where('craftsman.availabilityStatus = :status', { status: 'available' })
      .andWhere('craftsman.isVerified = true')
      .andWhere(
        `ST_DWithin(
          craftsman.current_location,
          ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
          :radius
        )`,
        { lat, lng, radius: radiusKm * 1000 },
      )
      .orderBy(
        `ST_Distance(
          craftsman.current_location,
          ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography
        )`,
        'ASC',
      );

    if (serviceId) {
      query.andWhere('service.id = :serviceId', { serviceId });
    }

    return query.getMany();
  }

  async updateRating(craftsmanId: string): Promise<void> {
    await this.craftsmanRepo.query(
      `UPDATE craftsmen
       SET rating = (
         SELECT COALESCE(AVG(rating), 0)
         FROM reviews
         WHERE craftsman_id = $1
       ),
       total_reviews = (
         SELECT COUNT(*)
         FROM reviews
         WHERE craftsman_id = $1
       )
       WHERE id = $1`,
      [craftsmanId],
    );
  }

  async assignService(
    userId: string,
    serviceId: string,
  ): Promise<void> {
    const craftsman = await this.findByUserId(userId);
    await this.craftsmanRepo.query(
      `INSERT INTO craftsman_services (craftsman_id, service_id)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [craftsman.id, serviceId],
    );
  }

  async removeService(userId: string, serviceId: string): Promise<void> {
    const craftsman = await this.findByUserId(userId);
    await this.craftsmanRepo.query(
      `DELETE FROM craftsman_services
       WHERE craftsman_id = $1 AND service_id = $2`,
      [craftsman.id, serviceId],
    );
  }
}