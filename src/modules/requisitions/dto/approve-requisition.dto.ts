/**
 * DTO duyệt đề nghị cấp hàng: danh sách dòng cần giảm số lượng.
 *
 * Dòng không gửi lên được duyệt đúng bằng số lượng cửa hàng yêu cầu.
 */

import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';

export class ApproveRequisitionItemDto {
  @Type(() => Number)
  @IsInt()
  itemId: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  approvedQuantity: number;
}

export class ApproveRequisitionDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ApproveRequisitionItemDto)
  items?: ApproveRequisitionItemDto[];
}
