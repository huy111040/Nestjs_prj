/**
 * DTO tạo nhóm hàng: tên 2-100 ký tự (duy nhất) và mô tả tuỳ chọn.
 */

import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class CreateCategoryDto {
  @IsString()
  @Length(2, 100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}
