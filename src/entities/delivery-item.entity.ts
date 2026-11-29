/**
 * Entity bảng delivery_items - một dòng hàng của phiếu xuất kho.
 *
 * Lưu số lượng kho xuất và số lượng cửa hàng thực nhận để xác định phần hàng
 * thiếu/hỏng cần xuất bổ sung.
 */

import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimalTransformer } from '../common/transformers/decimal.transformer';
import { Delivery } from './delivery.entity';
import { Product } from './product.entity';
import { Unit } from './unit.entity';

@Entity('delivery_items')
export class DeliveryItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Delivery, (delivery) => delivery.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'delivery_id' })
  delivery: Delivery;

  @Column({ name: 'delivery_id' })
  deliveryId: number;

  @ManyToOne(() => Product, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ name: 'product_id' })
  productId: number;

  @ManyToOne(() => Unit, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'unit_id' })
  unit: Unit;

  @Column({ name: 'unit_id' })
  unitId: number;

  @Column({
    type: 'decimal',
    precision: 15,
    scale: 3,
    transformer: decimalTransformer,
  })
  quantity: number;

  @Column({
    name: 'base_quantity',
    type: 'decimal',
    precision: 15,
    scale: 3,
    transformer: decimalTransformer,
  })
  baseQuantity: number;

  @Column({
    name: 'received_quantity',
    type: 'decimal',
    precision: 15,
    scale: 3,
    nullable: true,
    transformer: decimalTransformer,
  })
  receivedQuantity?: number | null;

  @Column({
    name: 'received_base_quantity',
    type: 'decimal',
    precision: 15,
    scale: 3,
    nullable: true,
    transformer: decimalTransformer,
  })
  receivedBaseQuantity?: number | null;

  @Column({ nullable: true, length: 255 })
  note?: string;
}
