/**
 * Bộ lọc báo cáo: khoảng ngày, cửa hàng và kho (multi-warehouse).
 *
 * QueryRevenueTrendDto thêm cách gộp kỳ (ngày/tháng); QueryTopProductsDto thêm
 * thứ tự xếp hạng (doanh thu/số lượng) và số lượng bản ghi.
 */

import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class QueryDashboardDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  storeId?: number;

  /** Lọc theo kho: chỉ tính chứng từ/sales thuộc kho này (STEP 9, kế hoạch đa kho). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  warehouseId?: number;
}

export class QueryRevenueTrendDto extends QueryDashboardDto {
  @IsOptional()
  @IsIn(['day', 'month'])
  groupBy?: 'day' | 'month' = 'month';
}

export class QueryTopProductsDto extends QueryDashboardDto {
  @IsOptional()
  @IsIn(['revenue', 'quantity'])
  orderBy?: 'revenue' | 'quantity' = 'revenue';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 10;
}

export class ExportDashboardWordDto {
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'Tháng báo cáo phải có định dạng YYYY-MM',
  })
  month?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  storeId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  warehouseId?: number;
}
