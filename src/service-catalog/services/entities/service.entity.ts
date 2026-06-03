import { Column, Entity, ManyToOne, ManyToMany, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';
import { Category } from '../../categories/entities/category.entity';
import { Craftsman } from '../../../craftsmen/entities/craftsman.entity';

export type PricingUnit = 'fixed' | 'hourly' | 'per_sqft';

@Entity('services')
export class Service extends BaseEntity {
  @ManyToOne(() => Category, (category) => category.services, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn()
  category: Category;

  @Column()
  categoryId: string;

  @Column({ unique: true })
  name: string;

  @Column({ unique: true })
  slug: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  basePrice: number;

  @Column({ type: 'varchar', default: 'fixed' })
  unit: PricingUnit;

  @Column({ nullable: true })
  estimatedDurationMinutes: number;

  @Column({ nullable: true, type: 'text' })
  description: string;

  @Column({ default: true })
  isActive: boolean;

  @ManyToMany(() => Craftsman, (craftsman) => craftsman.services)
  craftsmen: Craftsman[];
}