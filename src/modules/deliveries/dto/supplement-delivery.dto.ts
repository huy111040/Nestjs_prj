/**
 * DTO tạo phiếu xuất bổ sung: chỉ cần ghi chú, số lượng lấy từ phần thiếu của
 * phiếu xuất gốc.
 */

import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SupplementDeliveryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;
}
