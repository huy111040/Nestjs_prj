/**
 * Enum lý do trả hàng (cột `returns.reason`), bắt buộc khi cửa hàng tạo phiếu trả.
 *
 * Lý do được lưu lại để kho quyết định nhập lại hàng vào tồn kho hay ghi nhận hao hụt,
 * và để thống kê nguyên nhân hàng kém chất lượng theo cửa hàng.
 */

export enum ReturnReason {
  /** Hàng bị hư hỏng (móp, vỡ, biến dạng) trong quá trình vận chuyển hoặc trưng bày. */
  DAMAGED = 'DAMAGED',
  /** Hàng đã/quá hạn sử dụng. */
  EXPIRED = 'EXPIRED',
  /** Kho xuất sai mặt hàng so với đề nghị của cửa hàng. */
  WRONG_ITEM = 'WRONG_ITEM',
  /** Cửa hàng nhận thừa so với số lượng đã đề nghị. */
  EXCESS = 'EXCESS',
  /** Nguyên nhân khác, ghi rõ ở phần ghi chú của phiếu. */
  OTHER = 'OTHER',
}