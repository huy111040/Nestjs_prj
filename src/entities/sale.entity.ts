/**
 * Entity bảng sales - phiếu bán, mỗi phiếu tương ứng một hoá đơn tại quầy.
 *
 * Lưu tổng doanh thu, người tạo và bộ dấu vết kiểm toán khi huỷ (lý do, người huỷ,
 * thời điểm huỷ) để giải trình khi số liệu doanh thu bị điều chỉnh.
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
import { SaleStatus } from '../common/enums/sale-status.enum';
import { decimalTransformer } from '../common/transformers/decimal.transformer';
import { Location } from './location.entity';
import { SaleItem } from './sale-item.entity';
import { User } from './user.entity';

@Entity('sales')
export class Sale {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 30 })
  code: string;

  @ManyToOne(() => Location, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'store_id' })
  store: Location;

  @Column({ name: 'store_id' })
  storeId: number;

  @Column({ name: 'sale_date', type: 'date' })
  saleDate: string;

  @Column({
    type: 'enum',
    enum: SaleStatus,
    default: SaleStatus.RECORDED,
  })
  status: SaleStatus;

  @Column({
    name: 'total_revenue',
    type: 'decimal',
    precision: 15,
    scale: 2,
    transformer: decimalTransformer,
    default: 0,
  })
  totalRevenue: number;

  @Column({ nullable: true, length: 255 })
  note?: string;

  /**
   * Lý do huỷ phiếu bán.
   * Bắt buộc nhập khi huỷ để phục vụ kiểm toán: biết ai huỷ, huỷ lúc nào và vì sao,
   * tránh việc xoá doanh thu mà không có dấu vết giải trình.
   */
  @Column({ name: 'cancel_reason', type: 'varchar', nullable: true, length: 255 })
  cancelReason?: string | null;

  /** Người thực hiện huỷ phiếu (khác với người bán nếu admin/quản lý huỷ). */
  @Column({ name: 'cancelled_by', type: 'int', nullable: true })
  cancelledBy?: number | null;

  @Column({ name: 'cancelled_at', type: 'datetime', nullable: true })
  cancelledAt?: Date | null;

  @Column({ name: 'created_by' })
  createdBy: number;

  /**
   * Người tạo phiếu bán (nhân viên bán hàng hoặc quản lý cửa hàng).
   * Quan hệ chỉ phục vụ đọc tên người bán khi hiển thị/đối soát, không tạo thêm
   * khoá ngoại vì cột created_by đã tồn tại trong bảng.
   */
  @ManyToOne(() => User, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'created_by' })
  creator?: User;

  @OneToMany(() => SaleItem, (item) => item.sale, { cascade: true })
  items: SaleItem[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
