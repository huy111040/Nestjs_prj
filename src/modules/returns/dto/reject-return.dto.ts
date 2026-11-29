/**
 * DTO từ chối phiếu trả hàng: lý do bắt buộc, tối đa 255 ký tự.
 */

import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RejectReturnDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason: string;
}
