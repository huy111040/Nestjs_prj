/**
 * Enum loại giao dịch kho (cột `inventory_transactions.type`) — dùng như "thẻ kho".
 *
 * Mỗi lần tồn kho thay đổi, một dòng giao dịch được ghi kèm loại để biết số tồn
 * tăng/giảm do nghiệp vụ nào. Nhờ đó có thể đối chiếu chênh lệch tồn kho theo
 * từng loại nghiệp vụ và lọc lịch sử trên trang "Tồn kho".
 */

export enum InventoryTransactionType {
  /** Nhập kho: cộng tồn kho trung tâm theo phiếu nhập thủ công. */
  IMPORT = 'IMPORT',
  /** Xuất kho: trừ tồn kho trung tâm khi phiếu xuất kho được duyệt. */
  DELIVERY_OUT = 'DELIVERY_OUT',
  /** Nhận hàng: cộng tồn cửa hàng theo số lượng thực nhận từ phiếu xuất. */
  DELIVERY_IN = 'DELIVERY_IN',
  /** Trả hàng: trừ tồn cửa hàng khi phiếu trả được duyệt. */
  RETURN_OUT = 'RETURN_OUT',
  /** Kho nhận hàng trả: cộng tồn kho trung tâm khi kho xác nhận đã nhận. */
  RETURN_IN = 'RETURN_IN',
  /** Bán hàng: trừ tồn cửa hàng khi ghi nhận đơn bán (và cộng lại khi huỷ phiếu bán). */
  SALE = 'SALE',
}