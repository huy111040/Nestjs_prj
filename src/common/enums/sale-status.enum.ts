/**
 * Enum trạng thái của phiếu bán (bảng `sales`), mỗi phiếu là một hoá đơn tại quầy.
 *
 * Chỉ phiếu RECORDED mới được tính vào doanh thu và sản lượng bán ở dashboard;
 * phiếu CANCELLED bị loại khỏi mọi số liệu và đã hoàn lại tồn kho.
 */

export enum SaleStatus {
  /** Đơn đã ghi nhận: đã snapshot đơn giá, tính doanh thu và trừ tồn cửa hàng. */
  RECORDED = 'RECORDED',
  /** Đơn bị huỷ: bắt buộc có lý do, đã lưu người huỷ/thời điểm huỷ và đã hoàn tồn kho. */
  CANCELLED = 'CANCELLED',
}