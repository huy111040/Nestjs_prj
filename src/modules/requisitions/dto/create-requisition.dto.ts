/**
 * DTO tạo đề nghị cấp hàng: ghi chú và ít nhất một dòng sản phẩm cần xin.
 */

import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { RequisitionItemDto } from './requisition-item.dto';

export class CreateRequisitionDto {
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
