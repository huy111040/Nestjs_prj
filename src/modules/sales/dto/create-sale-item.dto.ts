/**
 * Một dòng đơn bán: sản phẩm, ĐVT và số lượng bán (lớn hơn 0).
 */

import { Type } from 'class-transformer';
import { IsInt, IsNumber, Min } from 'class-validator';

export class CreateSaleItemDto {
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
