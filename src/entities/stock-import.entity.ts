/**
 * Entity bảng stock_imports - phiếu nhập kho thủ công vào kho trung tâm.
 *
 * Mỗi phiếu có mã PN + ngày, địa điểm nhận, người tạo và danh sách dòng hàng.
 */

import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Location } from './location.entity';
import { StockImportItem } from './stock-import-item.entity';

@Entity('stock_imports')
export class StockImport {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 30 })
  code: string;

  @ManyToOne(() => Location, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'location_id' })
  location: Location;

  @Column({ name: 'location_id' })
  locationId: number;

  @Column({ nullable: true, length: 255 })
  note?: string;

  @Column({ name: 'created_by' })
  createdBy: number;

  @OneToMany(() => StockImportItem, (item) => item.stockImport, {
    cascade: true,
  })
  items: StockImportItem[];

  @CreateDateColumn()
  createdAt: Date;
}
