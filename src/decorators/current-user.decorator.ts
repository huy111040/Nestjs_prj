/**
 * Lấy người dùng đang đăng nhập từ request qua @CurrentUser().
 *
 * Có thể truyền tên trường để chỉ lấy một giá trị, ví dụ @CurrentUser('id') lấy id
 * người dùng. Interface AuthUser mô tả dữ liệu mà JwtStrategy gắn vào request.
 */

import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from '../common/enums/role.enum';

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  locationId?: number;
}

export const CurrentUser = createParamDecorator(
  (data: keyof AuthUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as AuthUser;
    return data ? user?.[data] : user;
  },
);
