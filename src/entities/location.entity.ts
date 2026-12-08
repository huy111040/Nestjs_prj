/**
 * Entity bảng locations - kho trung tâm và các cửa hàng.
 *
 * Cột `type` phân biệt kho/cửa hàng và quyết định nghiệp vụ nào được tác động
 * lên địa điểm đó; địa điểm ngừng hoạt động được đánh dấu qua `isActive`.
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
import { LocationType } from '../common/enums/location-type.enum';
import { User } from './user.entity';

@Entity('locations')
export class Location {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 20 })
  code: string;

  @Column({ length: 150 })
  name: string;

  @Column({ type: 'enum', enum: LocationType })
  type: LocationType;

  /**
   * Kho phục vụ — CHỈ có nghĩa với location type = STORE (multi-warehouse).
   * Stores trỏ tới một kho WAREHOUSE; kho thì cột này luôn null.
   * Xoá kho sẽ tự SET NULL cửa hàng gắn kho đó (FK ON DELETE SET NULL).
   */
  @ManyToOne(() => Location, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse?: Location | null;

  @Column({ name: 'warehouse_id', type: 'int', nullable: true })
  warehouseId?: number | null;

  @Column({ nullable: true, length: 255 })
  address?: string;

  @Column({ nullable: true, length: 20 })
  phone?: string;

  @Column({ default: true })
  isActive: boolean;

  @OneToMany(() => User, (user) => user.location)
  users: User[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
