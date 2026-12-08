/**
 * DTO tạo tài khoản: username 3-50 ký tự, mật khẩu tối thiểu 6, họ tên, vai trò
 * và địa điểm (`locationId`).
 *
 * `locationId` để optional ở DTO vì ràng buộc theo vai trò do service quyết
 * định (`resolveLocation`): STORE_MANAGER/STORE_STAFF bắt buộc gán cửa hàng,
 * WAREHOUSE_MANAGER bắt buộc gán kho (multi-warehouse), ADMIN không cần.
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

export class CreateUserDto {
  @IsString()
  @Length(3, 50)
  username: string;

  @IsString()
  @MinLength(6)
  @MaxLength(72)
  password: string;

  @IsString()
  @Length(2, 100)
  fullName: string;

  @IsEnum(Role)
  role: Role;

  @IsOptional()
  @IsInt()
  locationId?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
