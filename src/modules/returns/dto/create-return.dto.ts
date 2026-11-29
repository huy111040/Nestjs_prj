/**
 * DTO tạo phiếu trả hàng: lý do trả (bắt buộc, là enum), ghi chú và danh sách
 * hàng trả.
 */

import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { ReturnReason } from '../../../common/enums/return-reason.enum';
import { ReturnItemDto } from './return-item.dto';

export class CreateReturnDto {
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
