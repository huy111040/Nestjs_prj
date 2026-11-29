/**
 * Entity bảng stock_import_items - một dòng hàng của phiếu nhập kho.
 *
 * Lưu số lượng theo ĐVT đã chọn và số lượng đã quy đổi về ĐVT cơ bản.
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
import { StockImport } from './stock-import.entity';
import { Unit } from './unit.entity';

@Entity('stock_import_items')
export class StockImportItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => StockImport, (stockImport) => stockImport.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'import_id' })
  stockImport: StockImport;

  @Column({ name: 'import_id' })
  importId: number;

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
}
