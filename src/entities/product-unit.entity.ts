/**
 * Entity bảng product_units - cấu hình quy đổi ĐVT và giá bán của một sản phẩm.
 *
 * Mỗi dòng gắn một sản phẩm với một ĐVT, kèm hệ số quy đổi về ĐVT cơ bản và giá
 * bán theo ĐVT đó; ràng buộc duy nhất trên cặp (product_id, unit_id).
 */

import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { decimalTransformer } from '../common/transformers/decimal.transformer';
import { Product } from './product.entity';
import { Unit } from './unit.entity';

@Entity('product_units')
@Unique(['productId', 'unitId'])
export class ProductUnit {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Product, (product) => product.productUnits, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ name: 'product_id' })
  productId: number;

  @ManyToOne(() => Unit, (unit) => unit.productUnits, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'unit_id' })
  unit: Unit;

  @Column({ name: 'unit_id' })
  unitId: number;

  /** Số đơn vị cơ bản trong 1 đơn vị này (Lon = 1, Lốc = 6, Thùng = 24) */
  @Column({ type: 'int' })
  factor: number;

  /** Giá bán theo đơn vị này (VND) */
  @Column({
    type: 'decimal',
    precision: 15,
    scale: 2,
    default: 0,
    transformer: decimalTransformer,
  })
  price: number;
}
