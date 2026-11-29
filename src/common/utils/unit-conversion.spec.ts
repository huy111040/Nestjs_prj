/**
 * Unit test cho `toBaseQuantity` trong unit-conversion.ts.
 *
 * Kiểm tra quy đổi theo hệ số và việc chặn số lượng âm, hệ số không hợp lệ.
 */

import { toBaseQuantity } from './unit-conversion';

describe('toBaseQuantity', () => {
  it('quy đổi thùng sang lon', () => {
    expect(toBaseQuantity(2, 24)).toBe(48);
  });

  it('quy đổi lốc sang lon', () => {
    expect(toBaseQuantity(3, 6)).toBe(18);
  });

  it('làm tròn tối đa 3 chữ số thập phân', () => {
    expect(toBaseQuantity(1.2345, 1)).toBe(1.235);
  });

  it('báo lỗi khi hệ số quy đổi không hợp lệ', () => {
    expect(() => toBaseQuantity(1, 0)).toThrow('Hệ số quy đổi không hợp lệ');
  });

  it('báo lỗi khi số lượng âm', () => {
    expect(() => toBaseQuantity(-1, 1)).toThrow('Số lượng không hợp lệ');
  });
});
