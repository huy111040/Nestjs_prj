/**
 * Entity bảng units - đơn vị tính (Lon, Lốc, Thùng, Kg...).
 *
 * Một ĐVT được dùng lại cho nhiều sản phẩm thông qua bảng product_units.
 */

import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ProductUnit } from './product-unit.entity';

@Entity('units')
export class Unit {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 50 })
  name: string;

  @OneToMany(() => ProductUnit, (productUnit) => productUnit.unit)
  productUnits: ProductUnit[];
}
