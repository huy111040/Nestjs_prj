/**
 * Bộ lọc danh sách người bán: chỉ gồm tham số cửa hàng (chi tiết ở khối comment
 * bên dưới).
 */

import { Type } from 'class-transformer';
import { IsInt, IsOptional } from 'class-validator';

/**
 * Bộ lọc danh sách người bán.
 * Quản trị viên và quản lý kho có thể xem người bán của một cửa hàng cụ thể;
 * quản lý cửa hàng luôn bị ép về cửa hàng mình nên tham số này không mở rộng
 * được phạm vi dữ liệu.
 */
export class QuerySellersDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  storeId?: number;
}
