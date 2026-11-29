/**
 * Enum vai trò người dùng của hệ thống ERP.
 *
 * Vai trò quyết định quyền truy cập endpoint (qua decorator `@Roles`), phạm vi
 * dữ liệu được xem (cửa hàng nào) và menu hiển thị trên giao diện.
 * Giá trị được lưu nguyên dạng chuỗi trong cột `users.role` và trong payload JWT.
 */

export enum Role {
  /** Quản trị viên: toàn quyền, quản lý tài khoản, cấu hình danh mục, xem toàn hệ thống. */
  ADMIN = 'ADMIN',
  /** Quản lý kho trung tâm: nhập kho, duyệt đề nghị cấp hàng, duyệt và xuất phiếu xuất kho, nhận hàng trả. */
  WAREHOUSE_MANAGER = 'WAREHOUSE_MANAGER',
  /** Quản lý cửa hàng: tạo đề nghị cấp hàng, xác nhận nhận hàng, tạo phiếu trả, huỷ phiếu bán, đối soát doanh thu cửa hàng. */
  STORE_MANAGER = 'STORE_MANAGER',
  /**
   * Nhân viên bán hàng tại quầy của một cửa hàng.
   * Vai trò này chỉ được nhập đơn bán, xem tồn kho và danh mục để tra cứu;
   * không được duyệt, huỷ phiếu hoặc xem số liệu tổng hợp của cửa hàng.
   */
  STORE_STAFF = 'STORE_STAFF',
}