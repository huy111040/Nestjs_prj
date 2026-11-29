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
