/**
 * Khai báo danh sách vai trò được phép gọi endpoint qua @Roles(...).
 *
 * Metadata được gắn vào handler/controller dưới khoá ROLES_KEY để RolesGuard đọc lại.
 */

import { SetMetadata } from '@nestjs/common';
import { Role } from '../common/enums/role.enum';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
