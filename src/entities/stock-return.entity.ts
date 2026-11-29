/**
 * Entity bảng returns - phiếu trả hàng từ cửa hàng về kho trung tâm.
 *
 * Bắt buộc có lý do trả, theo dõi trạng thái duyệt và mốc kho xác nhận đã nhận
 * hàng để biết tồn kho được cộng lại khi nào.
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
import { ReturnReason } from '../common/enums/return-reason.enum';
import { ReturnStatus } from '../common/enums/return-status.enum';
import { Location } from './location.entity';
import { StockReturnItem } from './stock-return-item.entity';

@Entity('returns')
export class StockReturn {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 30 })
  code: string;

  @ManyToOne(() => Location, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'store_id' })
  store: Location;

  @Column({ name: 'store_id' })
  storeId: number;

  @ManyToOne(() => Location, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Location;

  @Column({ name: 'warehouse_id' })
  warehouseId: number;

  @Column({
    type: 'enum',
    enum: ReturnStatus,
    default: ReturnStatus.PENDING,
  })
  status: ReturnStatus;

  @Column({ type: 'enum', enum: ReturnReason })
  reason: ReturnReason;

  @Column({ nullable: true, length: 255 })
  note?: string;

  @Column({
    name: 'reject_reason',
    type: 'varchar',
    nullable: true,
    length: 255,
  })
  rejectReason?: string | null;

  @Column({ name: 'created_by' })
  createdBy: number;

  @Column({ name: 'approved_by', type: 'int', nullable: true })
  approvedBy?: number | null;

  @Column({ name: 'approved_at', type: 'datetime', nullable: true })
  approvedAt?: Date | null;

  @Column({ name: 'received_by', type: 'int', nullable: true })
  receivedBy?: number | null;

  @Column({ name: 'received_at', type: 'datetime', nullable: true })
  receivedAt?: Date | null;

  @OneToMany(() => StockReturnItem, (item) => item.stockReturn, {
    cascade: true,
  })
  items: StockReturnItem[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
