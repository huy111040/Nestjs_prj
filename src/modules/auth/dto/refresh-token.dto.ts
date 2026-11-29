/**
 * DTO làm mới token: cho phép client gửi refreshToken trong body.
 *
 * Nếu bỏ trống, AuthController sẽ đọc refresh token từ cookie httpOnly.
 */

import { IsOptional, IsString } from 'class-validator';

export class RefreshTokenDto {
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
