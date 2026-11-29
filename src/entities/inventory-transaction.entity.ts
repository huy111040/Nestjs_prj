/**
 * Entity bảng inventory_transactions - lịch sử giao dịch kho (thẻ kho).
 *
 * Mỗi lần tồn kho thay đổi đều ghi một dòng gồm số thay đổi, loại giao dịch và
 * tham chiếu tới phiếu phát sinh (refType/refId) để đối chiếu chênh lệch.
 */

import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { InventoryTransactionType } from '../common/enums/inventory-transaction-type.enum';
import { decimalTransformer } from '../common/transformers/decimal.transformer';
import { Location } from './location.entity';
import { Product } from './product.entity';

@Entity('inventory_transactions')
export class InventoryTransaction {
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

  @Column({
    name: 'quantity_change',
    type: 'decimal',
    precision: 15,
    scale: 3,
    transformer: decimalTransformer,
  })
  quantityChange: number;

  @Column({ type: 'enum', enum: InventoryTransactionType })
  type: InventoryTransactionType;

  @Column({ name: 'ref_type', nullable: true, length: 50 })
  refType?: string;

  @Column({ name: 'ref_id', nullable: true })
  refId?: number;

  @Column({ nullable: true, length: 255 })
  note?: string;

  @Column({ name: 'created_by', nullable: true })
  createdBy?: number;

  @CreateDateColumn()
  createdAt: Date;
}
