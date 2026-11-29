/**
 * Enum trạng thái của phiếu trả hàng (bảng `returns`).
 *
 * Trả hàng là luồng ngược của cấp hàng: hàng đi từ cửa hàng về kho trung tâm.
 * Duyệt phiếu thì trừ tồn cửa hàng, kho xác nhận nhận thì cộng tồn kho trung tâm.
 */

export enum ReturnStatus {
  /** Cửa hàng đã tạo phiếu trả kèm lý do, đang chờ quản trị viên/quản lý kho duyệt; chưa đổi tồn kho. */
  PENDING = 'PENDING',
  /** Kho đã duyệt và đã trừ tồn cửa hàng; đang chờ kho xác nhận đã nhận hàng thực tế. */
  APPROVED = 'APPROVED',
  /** Kho đã xác nhận số thực nhận và đã cộng tồn kho trung tâm. */
  RECEIVED = 'RECEIVED',
  /** Kho từ chối phiếu trả kèm lý do (`rejectReason`); tồn kho không đổi. */
  REJECTED = 'REJECTED',
  /** Cửa hàng tự huỷ phiếu trả khi còn PENDING. */
  CANCELLED = 'CANCELLED',
}