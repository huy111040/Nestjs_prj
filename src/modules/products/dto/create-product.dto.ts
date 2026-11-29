/**
 * DTO tạo sản phẩm: SKU, tên, nhóm hàng, ĐVT cơ bản và danh sách quy đổi ĐVT
 * kèm giá bán (ít nhất một dòng).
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

export class CreateProductDto {
  @IsString()
  @Length(1, 30)
  sku: string;

  @IsString()
  @Length(2, 150)
  name: string;

  @Type(() => Number)
  @IsInt()
  categoryId: number;

  @Type(() => Number)
  @IsInt()
  baseUnitId: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ProductUnitDto)
  units: ProductUnitDto[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
