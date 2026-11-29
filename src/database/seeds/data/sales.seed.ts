/**
 * Khai báo kiểu dữ liệu và dữ liệu mẫu cho phiếu bán tại quầy.
 *
 * Mỗi bản ghi có monthOffset (0 = tháng hiện tại, 1 = tháng trước) để dashboard
 * có sẵn số liệu xu hướng doanh thu theo tháng.
 */

export interface SaleSeedItem {
  sku: string;
  unit: string;
  quantity: number;
}

export interface SaleSeed {
  storeCode: string;
  /** 0 = tháng hiện tại, 1 = tháng trước */
  monthOffset: number;
  day: number;
  note: string;
  createdBy: string;
  items: SaleSeedItem[];
}

export const saleSeeds: SaleSeed[] = [
  {
    storeCode: 'CH01',
    monthOffset: 1,
    day: 15,
    note: 'Sản lượng bán tháng trước',
    createdBy: 'ch01',
    items: [
      { sku: 'SP009', unit: 'Gói', quantity: 10 },
      { sku: 'SP014', unit: 'Kg', quantity: 5 },
    ],
  },
  {
    storeCode: 'CH01',
    monthOffset: 0,
    day: 1,
    note: 'Sản lượng bán đầu tháng',
    createdBy: 'ch01',
    items: [{ sku: 'SP009', unit: 'Gói', quantity: 8 }],
  },
  {
    storeCode: 'CH02',
    monthOffset: 1,
    day: 12,
    note: 'Sản lượng bán tháng trước',
    createdBy: 'ch02',
    items: [
      { sku: 'SP002', unit: 'Lon', quantity: 20 },
      { sku: 'SP004', unit: 'Chai', quantity: 10 },
    ],
  },
  {
    storeCode: 'CH02',
    monthOffset: 0,
    day: 1,
    note: 'Sản lượng bán đầu tháng',
    createdBy: 'ch02',
    items: [{ sku: 'SP002', unit: 'Lon', quantity: 12 }],
  },
  {
    storeCode: 'CH03',
    monthOffset: 1,
    day: 20,
    note: 'Sản lượng bán tháng trước',
    createdBy: 'ch03',
    items: [
      { sku: 'SP005', unit: 'Lon', quantity: 12 },
      { sku: 'SP006', unit: 'Hộp', quantity: 4 },
    ],
  },
  {
    storeCode: 'CH03',
    monthOffset: 0,
    day: 1,
    note: 'Sản lượng bán đầu tháng',
    createdBy: 'ch03',
    items: [{ sku: 'SP005', unit: 'Lon', quantity: 10 }],
  },
];

