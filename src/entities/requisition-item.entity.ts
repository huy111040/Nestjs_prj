/**
 * Entity bảng requisition_items - một dòng hàng của phiếu đề nghị cấp hàng.
 *
 * Lưu số lượng yêu cầu và số lượng được duyệt (có thể bị giảm), kèm bản quy đổi
 * về ĐVT cơ bản để làm cơ sở tạo phiếu xuất kho.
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
import { Requisition } from './requisition.entity';
import { Unit } from './unit.entity';

@Entity('requisition_items')
export class RequisitionItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Requisition, (requisition) => requisition.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'requisition_id' })
  requisition: Requisition;

  @Column({ name: 'requisition_id' })
  requisitionId: number;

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
    name: 'approved_quantity',
    type: 'decimal',
    precision: 15,
    scale: 3,
    nullable: true,
    transformer: decimalTransformer,
  })
  approvedQuantity?: number | null;

  @Column({
    name: 'approved_base_quantity',
    type: 'decimal',
    precision: 15,
    scale: 3,
    nullable: true,
    transformer: decimalTransformer,
  })
  approvedBaseQuantity?: number | null;
}
