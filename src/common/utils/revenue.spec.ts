/**
 * Unit test cho `roundMoney` và `calculateRevenue` trong revenue.ts.
 *
 * Kiểm tra làm tròn tiền và việc chặn số lượng/đơn giá âm.
 */

import { calculateRevenue, roundMoney } from './revenue';

describe('calculateRevenue', () => {
  it('tính doanh thu theo số lượng và đơn giá', () => {
    expect(calculateRevenue(2, 9500)).toBe(19000);
  });

  it('làm tròn đến 2 chữ số thập phân', () => {
    expect(calculateRevenue(1.5, 3333.33)).toBe(5000);
  });

  it('trả về 0 khi số lượng bằng 0', () => {
    expect(calculateRevenue(0, 15000)).toBe(0);
  });

  it('báo lỗi khi số lượng âm', () => {
    expect(() => calculateRevenue(-1, 1000)).toThrow('Số lượng không hợp lệ');
  });

  it('báo lỗi khi đơn giá âm', () => {
    expect(() => calculateRevenue(1, -1000)).toThrow('Đơn giá không hợp lệ');
  });
});

describe('roundMoney', () => {
  it('làm tròn 2 chữ số thập phân', () => {
    expect(roundMoney(1234.567)).toBe(1234.57);
  });

  it('giữ nguyên số đã tròn', () => {
    expect(roundMoney(19000)).toBe(19000);
  });
});
