/**
 * DTO tạo kho/cửa hàng: mã 2-20 ký tự, tên, loại địa điểm, địa chỉ, số điện
 * thoại, trạng thái hoạt động và kho phục vụ (`warehouseId`).
 *
 * `warehouseId` chỉ hợp lệ với STORE (phải trỏ đến một WAREHOUSE đang hoạt
 * động); với WAREHOUSE bắt buộc để trống. Ràng buộc theo loại do service kiểm
 * tra để trả thông báo nghiệp vụ dễ hiểu.
 */

import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Min,
} from 'class-validator';
import { LocationType } from '../../../common/enums/location-type.enum';

export class CreateLocationDto {
  @IsString()
  @Length(2, 20)
  code: string;

  @IsString()
  @Length(2, 150)
  name: string;

  @IsEnum(LocationType)
  type: LocationType;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  warehouseId?: number | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
