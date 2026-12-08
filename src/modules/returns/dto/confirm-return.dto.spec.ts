import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ConfirmReturnDto } from './confirm-return.dto';

describe('ConfirmReturnDto', () => {
  it.each([
    {},
    { items: [] },
    { items: [{ itemId: 1 }] },
    { items: [{ itemId: 1, receivedQuantity: null }] },
    { items: [{ itemId: 1, receivedQuantity: -1 }] },
    { items: [{ itemId: 1, receivedQuantity: 0 }, { itemId: 1, receivedQuantity: 1 }] },
  ])('rejects invalid confirmations %j', (payload) => {
    expect(validateSync(plainToInstance(ConfirmReturnDto, payload))).not.toHaveLength(0);
  });

  it('accepts zero and fractional receipts with per-line notes', () => {
    const dto = plainToInstance(ConfirmReturnDto, {
      items: [
        { itemId: 1, receivedQuantity: 0, note: 'Không nhận được' },
        { itemId: 2, receivedQuantity: 0.125, note: 'Nhận thiếu' },
      ],
    });
    expect(validateSync(dto)).toEqual([]);
  });
});
