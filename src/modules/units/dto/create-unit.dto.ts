/**
 * DTO tạo đơn vị tính: tên 1-50 ký tự và phải duy nhất.
 */

import { IsString, Length } from 'class-validator';

export class CreateUnitDto {
  @IsString()
  @Length(1, 50)
  name: string;
}
