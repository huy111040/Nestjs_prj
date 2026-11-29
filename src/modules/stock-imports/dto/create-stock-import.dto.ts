/**
 * DTO tạo phiếu nhập kho: kho nhận (bắt buộc là kho trung tâm), ghi chú và danh
 * sách dòng hàng gồm sản phẩm, ĐVT, số lượng.
 */

import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class StockImportItemDto {
  @Type(() => Number)
  @IsInt()
  productId: number;

  @Type(() => Number)
  @IsInt()
  unitId: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0.001)
  quantity: number;
}

export class CreateStockImportDto {
  @Type(() => Number)
  @IsInt()
  locationId: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockImportItemDto)
  items: StockImportItemDto[];
}
