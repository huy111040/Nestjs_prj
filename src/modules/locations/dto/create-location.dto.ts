/**
 * DTO tạo kho/cửa hàng: mã 2-20 ký tự, tên, loại địa điểm, địa chỉ, số điện
 * thoại và trạng thái hoạt động.
 */

import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  MaxLength,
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
  @IsBoolean()
  isActive?: boolean;
}
