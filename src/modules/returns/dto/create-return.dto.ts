/**
 * DTO tạo phiếu trả hàng: phiếu xuất gốc (bắt buộc, để truy vết kho nhận hàng
 * trả), lý do trả (bắt buộc, là enum), ghi chú và danh sách hàng trả.
 */

import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ReturnReason } from '../../../common/enums/return-reason.enum';
import { ReturnItemDto } from './return-item.dto';

export class CreateReturnDto {
  /**
   * Multi-warehouse: phiếu trả phải truy vết về phiếu xuất gốc; kho nhận hàng
   * trả được suy từ kho của phiếu xuất này (server tự quyết, không nhận từ
   * client). Phiếu xuất phải thuộc cửa hàng đang tạo phiếu.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  deliveryId: number;

  @IsEnum(ReturnReason)
  reason: ReturnReason;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReturnItemDto)
  items: ReturnItemDto[];
}
