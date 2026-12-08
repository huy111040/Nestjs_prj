/**
 * Quy tắc phục vụ kho cho cửa hàng (multi-warehouse linh động).
 *
 * Thay vì gán cứng `locations.warehouse_id`, ADMIN có thể định nghĩa nhiều rule
 * có hiệu lực theo thời gian và ưu tiên. Lúc lập đề nghị, rule đang hiệu lực
 * được chọn và snapshot vào `requisitions.warehouse_id`; `locations.warehouse_id`
 * vẫn giữ vai trò mặc định dự phòng khi không có rule nào khớp.
 */

import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Location } from './location.entity';

@Entity('store_warehouse_rules')
export class StoreWarehouseRule {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Location, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'store_id' })
  store: Location;

  @Column({ name: 'store_id' })
  storeId: number;

  @ManyToOne(() => Location, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Location;

  @Column({ name: 'warehouse_id' })
  warehouseId: number;

  /** Rule có priority cao hơn thắng; bằng nhau thì rule mới hơn (id lớn hơn) thắng. */
  @Column({ default: 0 })
  priority: number;

  /** Hiệu lực từ thời điểm này (null = không giới hạn dưới). */
  @Column({ name: 'valid_from', type: 'datetime', nullable: true })
  validFrom?: Date | null;

  /** Hiệu lực đến thời điểm này (null = không giới hạn trên). */
  @Column({ name: 'valid_to', type: 'datetime', nullable: true })
  validTo?: Date | null;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ length: 255, nullable: true })
  note?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
