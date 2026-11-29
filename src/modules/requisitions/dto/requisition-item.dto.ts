/**
 * Một dòng đề nghị cấp hàng: sản phẩm, ĐVT và số lượng yêu cầu (lớn hơn 0).
 */

import { Type } from 'class-transformer';
import { IsInt, IsNumber, Min } from 'class-validator';

export class RequisitionItemDto {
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
