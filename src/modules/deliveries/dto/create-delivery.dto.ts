/**
 * DTO tạo phiếu xuất kho: mã đề nghị đã duyệt và ghi chú.
 */

import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateDeliveryDto {
  @Type(() => Number)
  @IsInt()
  requisitionId: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;
}
