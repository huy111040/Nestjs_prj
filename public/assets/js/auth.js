/**
 * Quản lý phiên đăng nhập ở phía trình duyệt.
 *
 * Cung cấp nhãn vai trò, trang mặc định theo vai trò, lấy hồ sơ người dùng và
 * kiểm tra đăng nhập/quyền trước khi render trang. Đây chỉ là lớp hỗ trợ trải
 * nghiệm - backend vẫn là nơi quyết định quyền cuối cùng.
 */

import { api, redirectToLogin } from './api.js';
import { stopDomainEvents } from './events.js';

export const ROLES = {
  ADMIN: 'ADMIN',
  WAREHOUSE_MANAGER: 'WAREHOUSE_MANAGER',
  STORE_MANAGER: 'STORE_MANAGER',
  STORE_STAFF: 'STORE_STAFF',
};

export const ROLE_LABELS = {
  ADMIN: 'Quản trị viên',
  WAREHOUSE_MANAGER: 'Quản lý kho',
  STORE_MANAGER: 'Quản lý cửa hàng',
  STORE_STAFF: 'Nhân viên cửa hàng',
};

/** Trang mặc định sau khi đăng nhập, khác nhau theo vai trò. */
export const HOME_BY_ROLE = {
  ADMIN: '/dashboard',
  WAREHOUSE_MANAGER: '/dashboard',
  STORE_MANAGER: '/dashboard',
  // Nhân viên bán hàng vào thẳng quầy bán để nhập đơn nhanh.
  STORE_STAFF: '/sales',
};

let cachedProfile = null;

export async function getProfile({ force = false } = {}) {
  if (cachedProfile && !force) return cachedProfile;
  cachedProfile = await api.get('/auth/profile');
  return cachedProfile;
}

/**
 * Kiểm tra phiên và quyền trước khi render trang.
 * Backend vẫn là nơi quyết định quyền cuối cùng.
 */
/**
 * Kiểm tra đăng nhập và danh sách vai trò trước khi render trang.
 * Kiểm tra FE chỉ hỗ trợ trải nghiệm người dùng; backend vẫn là lớp chặn quyền cuối cùng
 * và phải kiểm tra lại vai trò, cửa hàng và trạng thái tài khoản.
 */
export async function requireAuth(allowedRoles) {
  let profile;
  try {
    profile = await getProfile({ force: true });
  } catch {
    redirectToLogin();
    throw new Error('UNAUTHENTICATED');
  }

  if (allowedRoles && allowedRoles.length > 0) {
    if (!allowedRoles.includes(profile.role)) {
      // Chuyển về trang mặc định của chính vai trò để tránh vòng lặp chuyển hướng
      // khi nhân viên bán hàng cố mở trang không thuộc quyền.
      window.location.replace(`${HOME_BY_ROLE[profile.role] ?? '/dashboard'}?forbidden=1`);
      throw new Error('FORBIDDEN');
    }
  }

  return profile;
}

export function hasRole(profile, ...roles) {
  return !!profile && roles.includes(profile.role);
}

export function isAdmin(profile) {
  return profile?.role === ROLES.ADMIN;
}

export function isWarehouse(profile) {
  return profile?.role === ROLES.WAREHOUSE_MANAGER;
}

export function isStore(profile) {
  return profile?.role === ROLES.STORE_MANAGER;
}

/** Nhân viên bán hàng tại quầy. */
export function isStoreStaff(profile) {
  return profile?.role === ROLES.STORE_STAFF;
}

/** Quản lý cửa hàng hoặc nhân viên cửa hàng: đều bị giới hạn theo cửa hàng được gán. */
export function isStoreSide(profile) {
  return isStore(profile) || isStoreStaff(profile);
}

/** Được tạo đơn bán tại quầy. */
export function canCreateSale(profile) {
  return isStoreSide(profile);
}

/** Được huỷ phiếu bán và hoàn tồn. */
export function canCancelSale(profile) {
  return isAdmin(profile) || isStore(profile);
}

export function homePathFor(profile) {
  return HOME_BY_ROLE[profile?.role] ?? '/dashboard';
}

export async function logout() {
  stopDomainEvents();
  try {
    await api.post('/auth/logout');
  } catch {
    // Bỏ qua lỗi mạng, vẫn xoá phiên phía client.
  }
  cachedProfile = null;
  window.location.replace('/login');
}
