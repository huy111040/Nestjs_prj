/**
 * DTO cửa hàng xác nhận nhận hàng: số lượng thực nhận từng dòng (từ 0 đến số đã
 * xuất) kèm ghi chú thiếu/hỏng.
 */

import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ConfirmDeliveryItemDto {
  @Type(() => Number)
  @IsInt()
  itemId: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  receivedQuantity: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;
}

export class ConfirmDeliveryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ConfirmDeliveryItemDto)
  items?: ConfirmDeliveryItemDto[];
}
