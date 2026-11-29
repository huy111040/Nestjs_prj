/**
 * ValueTransformer của TypeORM cho các cột DECIMAL.
 *
 * MySQL trả DECIMAL về dạng string, transformer này ép về number để service
 * tính toán trực tiếp mà không phải parse thủ công ở từng chỗ.
 */

import { ValueTransformer } from 'typeorm';

/**
 * MySQL trả DECIMAL về dạng string. Transformer này giúp entity luôn nhận number.
 */
export const decimalTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) =>
    value === null || value === undefined ? value : Number(value),
};
