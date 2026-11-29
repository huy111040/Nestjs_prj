/**
 * Dữ liệu mẫu cho bảng locations: 1 kho trung tâm KHO_TT và 3 cửa hàng CH01-CH03.
 */

import { LocationType } from '../../../common/enums/location-type.enum';

export const locationSeeds = [
  {
    code: 'KHO_TT',
    name: 'Kho trung tâm',
    type: LocationType.WAREHOUSE,
    address: '123 Nguyễn Văn Linh, Quận 7, TP.HCM',
    phone: '0281234567',
    isActive: true,
  },
  {
    code: 'CH01',
    name: 'Cửa hàng Tạp hoá 1',
    type: LocationType.STORE,
    address: '45 Lê Văn Việt, Quận 9, TP.HCM',
    phone: '0282345678',
    isActive: true,
  },
  {
    code: 'CH02',
    name: 'Cửa hàng Tạp hoá 2',
    type: LocationType.STORE,
    address: '78 Phan Xích Long, Phú Nhuận, TP.HCM',
    phone: '0283456789',
    isActive: true,
  },
  {
    code: 'CH03',
    name: 'Cửa hàng Tạp hoá 3',
    type: LocationType.STORE,
    address: '12 Nguyễn Thị Minh Khai, Quận 1, TP.HCM',
    phone: '0284567890',
    isActive: true,
  },
];
