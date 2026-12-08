/**
 * DTO cập nhật tài khoản: mọi trường đều tuỳ chọn.
 *
 * Ràng buộc `locationId` theo vai trò do service kiểm tra (`resolveLocation`):
 * WAREHOUSE_MANAGER đổi role sang (hoặc đang là) QL kho mà thiếu kho → 400.
 * Khi đổi mật khẩu, service sẽ xoá hash refresh token cũ để buộc đăng nhập lại.
 */

import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Role } from '../../../common/enums/role.enum';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @Length(2, 100)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(72)
  password?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @IsInt()
  locationId?: number | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
