/**
 * Entity bảng users - tài khoản đăng nhập của hệ thống.
 *
 * Lưu mật khẩu đã băm, vai trò, cửa hàng được gán (chỉ với vai trò cửa hàng) và
 * hash refresh token hiện hành để có thể thu hồi phiên khi đổi mật khẩu/đăng xuất.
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
import { Role } from '../common/enums/role.enum';
import { Location } from './location.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 50 })
  username: string;

  @Column({ name: 'password_hash', length: 255 })
  passwordHash: string;

  @Column({ name: 'full_name', length: 100 })
  fullName: string;

  @Column({ type: 'enum', enum: Role })
  role: Role;

  @ManyToOne(() => Location, (location) => location.users, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'location_id' })
  location?: Location;

  @Column({ name: 'location_id', type: 'int', nullable: true })
  locationId?: number | null;

  @Column({ default: true })
  isActive: boolean;

  @Column({
    name: 'refresh_token_hash',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  refreshTokenHash?: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
