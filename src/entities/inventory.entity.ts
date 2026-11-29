/**
 * Entity bảng inventories - số tồn hiện tại của một sản phẩm tại một địa điểm.
 *
 * Số tồn luôn lưu theo ĐVT cơ bản; mỗi cặp (location_id, product_id) chỉ có một
 * dòng và chỉ được thay đổi qua InventoriesService.adjustStock.
 */

import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { decimalTransformer } from '../common/transformers/decimal.transformer';
import { Location } from './location.entity';
import { Product } from './product.entity';

@Entity('inventories')
@Unique(['locationId', 'productId'])
export class Inventory {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Location, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'location_id' })
  location: Location;

  @Column({ name: 'location_id' })
  locationId: number;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ name: 'product_id' })
  productId: number;

  /** Tồn kho luôn lưu theo đơn vị cơ bản */
  @Column({
    type: 'decimal',
    precision: 15,
    scale: 3,
    default: 0,
    transformer: decimalTransformer,
  })
  quantity: number;

  @UpdateDateColumn()
  updatedAt: Date;
}
