/**
 * DTO cập nhật sản phẩm: các trường tuỳ chọn.
 *
 * Nếu đổi ĐVT cơ bản thì bắt buộc gửi kèm danh sách quy đổi mới để tính lại giá.
 */

import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';
import { ProductUnitDto } from './product-unit.dto';

export class UpdateProductDto {
  @IsOptional()
  @IsString()
  @Length(1, 30)
  sku?: string;

  @IsOptional()
  @IsString()
  @Length(2, 150)
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  categoryId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  baseUnitId?: number;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ProductUnitDto)
  units?: ProductUnitDto[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
