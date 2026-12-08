/**
 * Dữ liệu mẫu cho bảng locations: 2 kho (KHO_TT, KHO_2) và 3 cửa hàng CH01-CH03.
 * Mỗi cửa hàng gắn với một kho phục vụ qua `warehouseCode` (CH03 thuộc KHO_2).
 */

import { LocationType } from '../../../common/enums/location-type.enum';

export interface LocationSeed {
  code: string;
  name: string;
  type: LocationType;
  address: string;
  phone: string;
  isActive: boolean;
  /** Chỉ dùng cho type = STORE: mã kho phục vụ (KHO_TT hoặc KHO_2). */
  warehouseCode?: string;
}

export const locationSeeds: LocationSeed[] = [
  {
    code: 'KHO_TT',
    name: 'Kho trung tâm',
    type: LocationType.WAREHOUSE,
    address: '100 Phạm Hùng, Hoà Xuân, Đà Nẵng',
    phone: '0281234567',
    isActive: true,
  },
  {
    code: 'KHO_2',
    name: 'Kho phụ Đà Nẵng',
    type: LocationType.WAREHOUSE,
    address: '54 Nguyễn Hữu Thọ, Hoà Minh, Đà Nẵng',
    phone: '0285678901',
    isActive: true,
  },
  {
    code: 'CH01',
    name: 'Cửa hàng Tạp hoá 1',
    type: LocationType.STORE,
    address: '152 Nguyễn Lương Bằng, Liên Chiểu, Đà Nẵng',
    phone: '0282345678',
    isActive: true,
    warehouseCode: 'KHO_TT',
  },
  {
    code: 'CH02',
    name: 'Cửa hàng Tạp hoá 2',
    type: LocationType.STORE,
    address: '1151 Nguyễn Tất Thành, Thanh Khê, Đà Nẵng',
    phone: '0283456789',
    isActive: true,
    warehouseCode: 'KHO_TT',
  },
  {
    code: 'CH03',
    name: 'Cửa hàng Tạp hoá 3',
    type: LocationType.STORE,
    address: '117 Hồ Xuân Hương, Ngũ Hành Sơn, Đà Nẵng',
    phone: '0284567890',
    isActive: true,
    warehouseCode: 'KHO_2',
  },
];