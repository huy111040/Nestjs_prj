/**
 * DTO tạo tài khoản: username 3-50 ký tự, mật khẩu tối thiểu 6, họ tên, vai trò
 * và cửa hàng (bắt buộc với vai trò quản lý/nhân viên cửa hàng).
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
