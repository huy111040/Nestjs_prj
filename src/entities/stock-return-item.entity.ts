/**
 * Entity bảng return_items - một dòng hàng của phiếu trả hàng.
 *
 * Lưu số lượng cửa hàng trả và số lượng kho thực nhận kèm ghi chú từng dòng.
 */

import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimalTransformer } from '../common/transformers/decimal.transformer';
import { Product } from './product.entity';
import { StockReturn } from './stock-return.entity';
import { Unit } from './unit.entity';

@Entity('return_items')
export class StockReturnItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => StockReturn, (stockReturn) => stockReturn.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'return_id' })
  stockReturn: StockReturn;

  @Column({ name: 'return_id' })
  returnId: number;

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
