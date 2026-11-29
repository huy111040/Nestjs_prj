/**
 * Nhóm vai trò dùng chung khi khai báo quyền cho endpoint.
 *
 * Mục đích: tránh lặp lại danh sách role ở từng controller và tránh bỏ sót
 * khi bổ sung vai trò mới, vì mọi endpoint đều phải khai báo quyền tường minh.
 */

import { Role } from '../enums/role.enum';

/** Toàn bộ vai trò đã đăng nhập, kể cả nhân viên bán hàng tại quầy. */
export const ALL_STAFF: Role[] = [
  Role.ADMIN,
  Role.WAREHOUSE_MANAGER,
  Role.STORE_MANAGER,
  Role.STORE_STAFF,
];

/** Vai trò được xem số liệu tổng hợp và các nghiệp vụ ngoài quầy bán. */
export const BACK_OFFICE: Role[] = [
  Role.ADMIN,
  Role.WAREHOUSE_MANAGER,
  Role.STORE_MANAGER,
];

/** Vai trò vận hành kho trung tâm. */
export const WAREHOUSE_SIDE: Role[] = [
  Role.ADMIN,
  Role.WAREHOUSE_MANAGER,
];

/** Vai trò làm việc tại cửa hàng và bị giới hạn dữ liệu theo cửa hàng được gán. */
export const STORE_SIDE: Role[] = [Role.STORE_MANAGER, Role.STORE_STAFF];
