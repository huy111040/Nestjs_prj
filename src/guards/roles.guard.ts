/**
 * Guard phân quyền theo cơ chế "đóng mặc định" cho toàn bộ endpoint.
 *
 * Đọc metadata @Roles(...) và đối chiếu với vai trò trong token; chi tiết nguyên
 * tắc hoạt động được ghi ở khối comment bên dưới.
 */

import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../common/enums/role.enum';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';

/**
 * Guard phân quyền theo cơ chế "đóng mặc định".
 *
 * Nguyên tắc hoạt động:
 * - Endpoint gắn @Public() được đi qua vì không cần đăng nhập (ví dụ đăng nhập, làm mới token).
 * - Endpoint không khai báo @Roles(...) sẽ bị chặn 403 thay vì cho qua.
 *   Điều này ngăn trường hợp thêm role mới (như nhân viên cửa hàng) tự động
 *   có quyền trên mọi API đọc mà lập trình viên quên khai báo.
 * - Endpoint có @Roles(...) chỉ cho phép đúng danh sách vai trò đã khai báo.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Không khai báo quyền nghĩa là chưa được cấu hình, không phải "mở cho tất cả".
    if (!requiredRoles || requiredRoles.length === 0) {
      throw new ForbiddenException(
        'Endpoint chưa được cấu hình quyền truy cập',
      );
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user || !requiredRoles.includes(user.role)) {
      throw new ForbiddenException('Bạn không có quyền thực hiện chức năng này');
    }

    return true;
  }
}
