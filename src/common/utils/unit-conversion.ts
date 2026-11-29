/**
 * Quy đổi số lượng theo ĐVT đã chọn về ĐVT cơ bản.
 *
 * Tồn kho luôn lưu theo ĐVT cơ bản nên mọi nghiệp vụ nhập/xuất/nhận/trả/bán
 * đều phải đi qua `toBaseQuantity` (ví dụ 2 thùng × hệ số 24 = 48 đơn vị cơ bản).
 * Hàm báo lỗi thay vì tiếp tục nếu số lượng âm hoặc hệ số quy đổi không hợp lệ.
 */

/**
 * Quy đổi số lượng theo ĐVT đã chọn về ĐVT cơ bản để lưu tồn kho thống nhất.
 * Ví dụ 2 thùng × factor 24 = 48 đơn vị cơ bản; hàm sẽ báo lỗi thay vì tiếp tục
 * nếu số lượng âm hoặc hệ số quy đổi không hợp lệ.
 */
export function toBaseQuantity(quantity: number, factor: number): number {
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error('Số lượng không hợp lệ');
  }
  if (!Number.isFinite(factor) || factor <= 0) {
    throw new Error('Hệ số quy đổi không hợp lệ');
  }

  return Math.round(quantity * factor * 1000) / 1000;
}
