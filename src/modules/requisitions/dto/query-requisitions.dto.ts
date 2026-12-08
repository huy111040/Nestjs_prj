/**
 * Bộ lọc đề nghị cấp hàng: theo trạng thái, cửa hàng, khoảng ngày và từ khoá
 * mã phiếu/ghi chú.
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
import { RequisitionStatus } from '../../../common/enums/requisition-status.enum';

export class QueryRequisitionsDto {
  @IsOptional()
  @IsEnum(RequisitionStatus)
  status?: RequisitionStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  storeId?: number;

  /**
   * Multi-warehouse: ADMIN lọc theo kho phục vụ; QL kho bị ép theo
   * locationId của mình ở service nên tham số này không cho ghi đè.
   */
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
