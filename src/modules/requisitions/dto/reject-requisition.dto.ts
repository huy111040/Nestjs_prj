/**
 * DTO từ chối đề nghị cấp hàng: lý do bắt buộc, tối đa 255 ký tự.
 */

import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RejectRequisitionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason: string;
}
