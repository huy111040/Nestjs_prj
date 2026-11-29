/**
 * Entity bảng deliveries - phiếu xuất kho từ kho trung tâm tới cửa hàng.
 *
 * Gắn với phiếu đề nghị đã duyệt, theo dõi trạng thái duyệt và xác nhận nhận
 * hàng; phiếu xuất bổ sung trỏ về phiếu gốc qua `parentDeliveryId`.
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
import { DeliveryStatus } from '../common/enums/delivery-status.enum';
import { DeliveryItem } from './delivery-item.entity';
import { Location } from './location.entity';
import { Requisition } from './requisition.entity';

@Entity('deliveries')
export class Delivery {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 30 })
  code: string;

  @ManyToOne(() => Requisition, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'requisition_id' })
  requisition: Requisition;

  @Column({ name: 'requisition_id' })
  requisitionId: number;

  @ManyToOne(() => Location, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Location;

  @Column({ name: 'warehouse_id' })
  warehouseId: number;

  @ManyToOne(() => Location, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'store_id' })
  store: Location;

  @Column({ name: 'store_id' })
  storeId: number;

  @ManyToOne(() => Delivery, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'parent_delivery_id' })
  parentDelivery?: Delivery | null;

  @Column({ name: 'parent_delivery_id', type: 'int', nullable: true })
  parentDeliveryId?: number | null;

  @Column({
    type: 'enum',
    enum: DeliveryStatus,
    default: DeliveryStatus.PENDING,
  })
  status: DeliveryStatus;

  @Column({ nullable: true, length: 255 })
  note?: string;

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

  @OneToMany(() => DeliveryItem, (item) => item.delivery, { cascade: true })
  items: DeliveryItem[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
