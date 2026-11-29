/**
 * DTO huỷ phiếu bán: lý do bắt buộc 3-255 ký tự (chi tiết lý do ở khối comment
 * bên dưới).
 */

import { IsString, Length } from 'class-validator';

/**
 * Yêu cầu huỷ phiếu bán.
 * Lý do là bắt buộc vì thao tác huỷ vừa hoàn tồn kho vừa loại phiếu khỏi số liệu
 * doanh thu; lý do được lưu lại để đối soát khi kiểm tra chênh lệch.
 */
export class CancelSaleDto {
  @IsString()
  @Length(3, 255, {
    message: 'Lý do huỷ phải có từ 3 đến 255 ký tự',
  })
  reason: string;
}
