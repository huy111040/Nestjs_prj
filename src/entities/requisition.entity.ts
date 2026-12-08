/**
 * Entity bảng requisitions - phiếu đề nghị cấp hàng do cửa hàng tạo.
 *
 * Theo dõi trạng thái duyệt, người/thời điểm duyệt và lý do từ chối để cửa hàng
 * biết yêu cầu của mình đang ở bước nào.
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
import { RequisitionStatus } from '../common/enums/requisition-status.enum';
import { Location } from './location.entity';
import { RequisitionItem } from './requisition-item.entity';

@Entity('requisitions')
export class Requisition {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 30 })
  code: string;

  @ManyToOne(() => Location, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'store_id' })
  store: Location;

  @Column({ name: 'store_id' })
  storeId: number;

  /**
   * Kho xuất hàng cho đề nghị — multi-warehouse.
   * Nguồn: locations.warehouse_id của store (suy lúc tạo đề nghị),
   * không cho phép client tuỳ ý chọn. FK RESTRICT để không xoá kho còn dùng.
   */
  @ManyToOne(() => Location, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Location;

  @Column({ name: 'warehouse_id' })
  warehouseId: number;

  @Column({
    type: 'enum',
    enum: RequisitionStatus,
    default: RequisitionStatus.PENDING,
  })
  status: RequisitionStatus;

  @Column({ nullable: true, length: 255 })
  note?: string;

  @Column({ name: 'created_by' })
  createdBy: number;

  @Column({ name: 'approved_by', type: 'int', nullable: true })
  approvedBy?: number | null;

  @Column({ name: 'approved_at', type: 'datetime', nullable: true })
  approvedAt?: Date | null;

  @Column({
    name: 'reject_reason',
    type: 'varchar',
    nullable: true,
    length: 255,
  })
  rejectReason?: string | null;

  @OneToMany(() => RequisitionItem, (item) => item.requisition, {
    cascade: true,
  })
  items: RequisitionItem[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
