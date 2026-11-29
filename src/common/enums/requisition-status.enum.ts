/**
 * Enum trạng thái của phiếu đề nghị cấp hàng (bảng `requisitions`).
 *
 * Trạng thái đi theo thứ tự: PENDING → APPROVED → DELIVERY_CREATED → FULFILLED.
 * Nhánh từ chối (REJECTED) và huỷ (CANCELLED) chỉ xảy ra khi phiếu còn PENDING.
 */

export enum RequisitionStatus {
  /** Cửa hàng đã gửi yêu cầu, đang chờ quản trị viên/quản lý kho duyệt. */
  PENDING = 'PENDING',
  /** Quản trị viên/quản lý kho đã duyệt (có thể duyệt giảm số lượng), chưa tạo phiếu xuất. */
  APPROVED = 'APPROVED',
  /** Đã duyệt và đã tạo phiếu xuất chính, chờ kho xử lý phiếu. */
  DELIVERY_CREATED = 'DELIVERY_CREATED',
  /** Bị từ chối kèm lý do (`rejectReason`), không tạo phiếu xuất. */
  REJECTED = 'REJECTED',
  /** Phiếu xuất đã được duyệt và kho đã trừ tồn: đề nghị hoàn tất. */
  FULFILLED = 'FULFILLED',
  /** Cửa hàng tự huỷ đề nghị khi còn chờ duyệt. */
  CANCELLED = 'CANCELLED',
}