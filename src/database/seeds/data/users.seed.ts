/**
 * Dữ liệu mẫu cho bảng users: 9 tài khoản thuộc 4 vai trò, mật khẩu gốc được
 * băm bằng bcrypt khi nạp; tài khoản cửa hàng được gắn mã cửa hàng tương ứng,
 * tài khoản quản lý kho được gắn mã kho (KHO_TT hoặc KHO_2).
 */

import { Role } from '../../../common/enums/role.enum';

export interface UserSeed {
  username: string;
  password: string;
  fullName: string;
  role: Role;
  locationCode?: string;
}

export const userSeeds: UserSeed[] = [
  {
    username: 'admin',
    password: 'Admin@123',
    fullName: 'Quản trị hệ thống',
    role: Role.ADMIN,
  },
  {
    username: 'khohang',
    password: 'Kho@123',
    fullName: 'Quản lý kho trung tâm',
    role: Role.WAREHOUSE_MANAGER,
    locationCode: 'KHO_TT',
  },
  {
    username: 'kho2',
    password: 'Kho2@123',
    fullName: 'Quản lý kho phụ',
    role: Role.WAREHOUSE_MANAGER,
    locationCode: 'KHO_2',
  },
  {
    username: 'ch01',
    password: 'Ch@123',
    fullName: 'Quản lý cửa hàng 1',
    role: Role.STORE_MANAGER,
    locationCode: 'CH01',
  },
  {
    username: 'ch02',
    password: 'Ch@123',
    fullName: 'Quản lý cửa hàng 2',
    role: Role.STORE_MANAGER,
    locationCode: 'CH02',
  },
  {
    username: 'ch03',
    password: 'Ch@123',
    fullName: 'Quản lý cửa hàng 3',
    role: Role.STORE_MANAGER,
    locationCode: 'CH03',
  },
  {
    username: 'nv01',
    password: 'Nv@123',
    fullName: 'Nhân viên bán hàng 1',
    role: Role.STORE_STAFF,
    locationCode: 'CH01',
  },
  {
    username: 'nv02',
    password: 'Nv@123',
    fullName: 'Nhân viên bán hàng 2',
    role: Role.STORE_STAFF,
    locationCode: 'CH01',
  },
  {
    username: 'nv03',
    password: 'Nv@123',
    fullName: 'Nhân viên bán hàng 3',
    role: Role.STORE_STAFF,
    locationCode: 'CH02',
  },
];
