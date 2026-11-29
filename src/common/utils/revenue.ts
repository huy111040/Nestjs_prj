/**
 * Hàm tính tiền dùng chung cho nghiệp vụ bán hàng.
 *
 * `roundMoney` làm tròn 2 chữ số thập phân, `calculateRevenue` tính doanh thu
 * một dòng bán = số lượng × đơn giá snapshot. Cả hai từ chối giá trị âm hoặc
 * không hữu hạn để không ghi nhận doanh thu sai.
 */

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('Giá trị tiền không hợp lệ');
  }
  return Math.round(value * 100) / 100;
}

/**
 * Tính doanh thu = số lượng bán × đơn giá snapshot.
 */
/**
 * Tính doanh thu một dòng bán bằng số lượng nhân giá snapshot của ĐVT.
 * Hàm làm tròn kết quả theo quy tắc tiền tệ và từ chối giá trị âm để tránh
 * ghi doanh thu sai khi dữ liệu đầu vào không hợp lệ.
 */
export function calculateRevenue(quantity: number, unitPrice: number): number {
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error('Số lượng không hợp lệ');
  }
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    throw new Error('Đơn giá không hợp lệ');
  }

  return roundMoney(quantity * unitPrice);
}
