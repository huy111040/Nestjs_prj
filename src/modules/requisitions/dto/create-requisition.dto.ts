/**
 * DTO tạo đề nghị cấp hàng: ghi chú và ít nhất một dòng sản phẩm cần xin.
 */

import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { RequisitionItemDto } from './requisition-item.dto';

export class CreateRequisitionDto {
  /**
   * Chỉ ADMIN được chỉ định cửa hàng thay (mặc định lấy user.locationId).
   * Role cửa hàng gửi field này → 403, không được thay cửa hàng của mình.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  storeId?: number;

  /**
   * Chỉ ADMIN được chọn kho xuất ngoại lệ. role cửa hàng gửi → 403;
   * nếu không gửi, kho được suy từ rule phục vụ hoặc warehouse_id của store.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  warehouseId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RequisitionItemDto)
  items: RequisitionItemDto[];
}
