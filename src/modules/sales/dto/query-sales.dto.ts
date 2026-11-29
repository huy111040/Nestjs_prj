/**
 * Bộ lọc phiếu bán: theo trạng thái, cửa hàng, nhân viên bán, khoảng ngày và từ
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
import { SaleStatus } from '../../../common/enums/sale-status.enum';

export class QuerySalesDto {
  @IsOptional()
  @IsEnum(SaleStatus)
  status?: SaleStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  storeId?: number;

  /**
   * Lọc theo nhân viên bán hàng, dùng cho quản lý cửa hàng đối soát doanh thu
   * theo từng nhân viên trong ngày. Nhân viên cửa hàng luôn bị ép xem đơn của
   * chính mình nên tham số này không mở rộng được phạm vi dữ liệu.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  createdBy?: number;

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
