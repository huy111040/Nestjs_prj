/**
 * Entity bảng products - sản phẩm (SKU) của hệ thống.
 *
 * Mỗi sản phẩm thuộc một nhóm hàng, có một ĐVT cơ bản để lưu tồn kho và danh
 * sách cấu hình ĐVT (product_units) kèm giá bán riêng cho từng ĐVT.
 */

import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Category } from './category.entity';
import { ProductUnit } from './product-unit.entity';
import { Unit } from './unit.entity';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 30 })
  sku: string;

  @Column({ length: 150 })
  name: string;

  @ManyToOne(() => Category, (category) => category.products, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'category_id' })
  category: Category;

  @Column({ name: 'category_id' })
  categoryId: number;

  @ManyToOne(() => Unit, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'base_unit_id' })
  baseUnit: Unit;

  @Column({ name: 'base_unit_id' })
  baseUnitId: number;

  @Column({ default: true })
  isActive: boolean;

  @OneToMany(() => ProductUnit, (productUnit) => productUnit.product, {
    cascade: true,
  })
  productUnits: ProductUnit[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
