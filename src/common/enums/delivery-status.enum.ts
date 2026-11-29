/**
 * Enum trạng thái của phiếu xuất kho (bảng `deliveries`).
 *
 * Mọi thay đổi tồn kho của luồng cấp hàng gắn với hai mốc: duyệt phiếu thì trừ tồn
 * kho trung tâm, cửa hàng xác nhận nhận thì cộng tồn cửa hàng.
 */

export enum DeliveryStatus {
  /** Phiếu vừa tạo từ đề nghị đã duyệt; chưa trừ tồn kho. */
  PENDING = 'PENDING',
  /** Kho đã duyệt và đã trừ tồn kho trung tâm; đang chờ cửa hàng xác nhận thực nhận. */
  APPROVED = 'APPROVED',
  /** Cửa hàng đã xác nhận số lượng thực nhận (kèm ghi chú thiếu/hỏng) và đã cộng tồn cửa hàng. */
  RECEIVED = 'RECEIVED',
  /** Phiếu bị huỷ khi còn PENDING; tồn kho không thay đổi. */
  CANCELLED = 'CANCELLED',
}