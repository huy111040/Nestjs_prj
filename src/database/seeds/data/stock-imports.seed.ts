/**
 * Dữ liệu mẫu cho 4 phiếu nhập kho ban đầu, dùng để tạo tồn kho cho kho trung
 * tâm (3 phiếu) và kho phụ KHO_2 (1 phiếu).
 */

export interface StockImportSeed {
  note: string;
  /** Mã kho nhập (mặc định KHO_TT nếu bỏ trống). */
  warehouseCode?: string;
  items: { sku: string; unit: string; quantity: number }[];
}

export const stockImportSeeds: StockImportSeed[] = [
  {
    note: 'Nhập hàng đầu kỳ',
    items: [
      { sku: 'SP001', unit: 'Thùng', quantity: 20 },
      { sku: 'SP003', unit: 'Thùng', quantity: 15 },
      { sku: 'SP009', unit: 'Thùng', quantity: 10 },
      { sku: 'SP014', unit: 'Bao', quantity: 20 },
      { sku: 'SP021', unit: 'Hộp', quantity: 15 },
      { sku: 'SP028', unit: 'Thùng', quantity: 25 },
    ],
  },
  {
    note: 'Nhập bổ sung đầu tháng',
    items: [
      { sku: 'SP002', unit: 'Thùng', quantity: 10 },
      { sku: 'SP004', unit: 'Lốc', quantity: 20 },
      { sku: 'SP010', unit: 'Thùng', quantity: 8 },
      { sku: 'SP015', unit: 'Bịch', quantity: 30 },
      { sku: 'SP022', unit: 'Hộp', quantity: 10 },
      { sku: 'SP029', unit: 'Lốc', quantity: 20 },
    ],
  },
  {
    note: 'Nhập hàng bổ sung giữa tháng',
    items: [
      { sku: 'SP005', unit: 'Lốc', quantity: 15 },
      { sku: 'SP006', unit: 'Thùng', quantity: 10 },
      { sku: 'SP016', unit: 'Bịch', quantity: 25 },
      { sku: 'SP023', unit: 'Lốc', quantity: 12 },
      { sku: 'SP030', unit: 'Thùng', quantity: 10 },
    ],
  },
  {
    note: 'Nhập hàng cho kho phụ Đà Nẵng',
    warehouseCode: 'KHO_2',
    items: [
      { sku: 'SP005', unit: 'Lốc', quantity: 10 },
      { sku: 'SP006', unit: 'Thùng', quantity: 5 },
      { sku: 'SP007', unit: 'Thùng', quantity: 4 },
      { sku: 'SP008', unit: 'Thùng', quantity: 4 },
      { sku: 'SP010', unit: 'Thùng', quantity: 3 },
      { sku: 'SP015', unit: 'Bịch', quantity: 5 },
    ],
  },
];
