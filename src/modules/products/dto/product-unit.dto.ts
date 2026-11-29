/**
 * Một dòng cấu hình ĐVT của sản phẩm: mã ĐVT, hệ số quy đổi (>= 1) và giá bán
 * theo ĐVT đó.
 */

import { Type } from 'class-transformer';
import { IsInt, IsNumber, Min } from 'class-validator';

export class ProductUnitDto {
  @Type(() => Number)
  @IsInt()
  unitId: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  factor: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price: number;
}
