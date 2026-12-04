/**
 * DTO kho xác nhận đã nhận hàng trả: số lượng thực nhận từng dòng kèm ghi chú.
 */

import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDefined,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ConfirmReturnItemDto {
  @Type(() => Number)
  @IsInt()
  itemId: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  receivedQuantity: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;
}

export class ConfirmReturnDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;

  @IsDefined()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((item: ConfirmReturnItemDto | null) => item?.itemId)
  @ValidateNested({ each: true })
  @Type(() => ConfirmReturnItemDto)
  items: ConfirmReturnItemDto[];
}
