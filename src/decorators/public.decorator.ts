/**
 * Đánh dấu endpoint công khai (không cần đăng nhập) qua @Public().
 *
 * JwtAuthGuard và RolesGuard đọc metadata IS_PUBLIC_KEY để bỏ qua kiểm tra quyền.
 */

import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
