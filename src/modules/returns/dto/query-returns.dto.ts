/**
 * Bộ lọc phiếu trả hàng: theo trạng thái, lý do trả, cửa hàng, khoảng ngày và từ
 * khoá mã phiếu/ghi chú.
 */

import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { ReturnReason } from '../../../common/enums/return-reason.enum';
import { ReturnStatus } from '../../../common/enums/return-status.enum';

export class QueryReturnsDto {
  @IsOptional()
  @IsEnum(ReturnStatus)
  status?: ReturnStatus;

  @IsOptional()
  @IsEnum(ReturnReason)
  reason?: ReturnReason;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  storeId?: number;

  /** Multi-warehouse: lọc theo kho nhận hàng trả (QL kho bị ép về kho mình). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  warehouseId?: number;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
