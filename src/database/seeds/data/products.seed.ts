/**
 * Dữ liệu mẫu cho sản phẩm: 30 SKU kèm danh sách quy đổi ĐVT và giá bán theo
 * từng ĐVT (tổng 62 cấu hình ĐVT).
 */

export interface ProductUnitSeed {
  unit: string;
  factor: number;
  price: number;
}

export interface ProductSeed {
  sku: string;
  name: string;
  category: string;
  baseUnit: string;
  units: ProductUnitSeed[];
}

export const productSeeds: ProductSeed[] = [
  // ===== Đồ uống =====
  {
    sku: 'SP001',
    name: 'Nước ngọt Coca-Cola lon 330ml',
    category: 'Đồ uống',
    baseUnit: 'Lon',
    units: [
      { unit: 'Lon', factor: 1, price: 10000 },
      { unit: 'Lốc', factor: 6, price: 58000 },
      { unit: 'Thùng', factor: 24, price: 220000 },
    ],
  },
  {
    sku: 'SP002',
    name: 'Nước ngọt Pepsi lon 330ml',
    category: 'Đồ uống',
    baseUnit: 'Lon',
    units: [
      { unit: 'Lon', factor: 1, price: 9500 },
      { unit: 'Lốc', factor: 6, price: 55000 },
      { unit: 'Thùng', factor: 24, price: 210000 },
    ],
  },
  {
    sku: 'SP003',
    name: 'Nước suối Aquafina 500ml',
    category: 'Đồ uống',
    baseUnit: 'Chai',
    units: [
      { unit: 'Chai', factor: 1, price: 5000 },
      { unit: 'Lốc', factor: 6, price: 28000 },
      { unit: 'Thùng', factor: 24, price: 105000 },
    ],
  },
  {
    sku: 'SP004',
    name: 'Trà xanh Không Độ 500ml',
    category: 'Đồ uống',
    baseUnit: 'Chai',
    units: [
      { unit: 'Chai', factor: 1, price: 8000 },
      { unit: 'Lốc', factor: 6, price: 45000 },
    ],
  },
  {
    sku: 'SP005',
    name: 'Cà phê lon Birdy 170ml',
    category: 'Đồ uống',
    baseUnit: 'Lon',
    units: [
      { unit: 'Lon', factor: 1, price: 12000 },
      { unit: 'Lốc', factor: 6, price: 70000 },
    ],
  },
  {
    sku: 'SP006',
    name: 'Sữa tươi Vinamilk 1L',
    category: 'Đồ uống',
    baseUnit: 'Hộp',
    units: [
      { unit: 'Hộp', factor: 1, price: 30000 },
      { unit: 'Thùng', factor: 12, price: 350000 },
    ],
  },
  {
    sku: 'SP007',
    name: 'Nước mắm Nam Ngư 500ml',
    category: 'Nhu yếu phẩm',
    baseUnit: 'Chai',
    units: [
      { unit: 'Chai', factor: 1, price: 35000 },
      { unit: 'Thùng', factor: 12, price: 400000 },
    ],
  },
  {
    sku: 'SP008',
    name: 'Dầu ăn Tường An 1L',
    category: 'Nhu yếu phẩm',
    baseUnit: 'Chai',
    units: [
      { unit: 'Chai', factor: 1, price: 45000 },
      { unit: 'Thùng', factor: 12, price: 520000 },
    ],
  },

  // ===== Bánh kẹo =====
  {
    sku: 'SP009',
    name: 'Bánh quy Oreo 133g',
    category: 'Bánh kẹo',
    baseUnit: 'Gói',
    units: [
      { unit: 'Gói', factor: 1, price: 15000 },
      { unit: 'Thùng', factor: 24, price: 340000 },
    ],
  },
  {
    sku: 'SP010',
    name: 'Kẹo dẻo Haribo 80g',
    category: 'Bánh kẹo',
    baseUnit: 'Gói',
    units: [
      { unit: 'Gói', factor: 1, price: 12000 },
      { unit: 'Thùng', factor: 24, price: 270000 },
    ],
  },
  {
    sku: 'SP011',
    name: 'Snack Oishi 40g',
    category: 'Bánh kẹo',
    baseUnit: 'Gói',
    units: [
      { unit: 'Gói', factor: 1, price: 7000 },
      { unit: 'Thùng', factor: 30, price: 195000 },
    ],
  },
  {
    sku: 'SP012',
    name: 'Socola KitKat',
    category: 'Bánh kẹo',
    baseUnit: 'Gói',
    units: [
      { unit: 'Gói', factor: 1, price: 10000 },
      { unit: 'Hộp', factor: 12, price: 115000 },
    ],
  },
  {
    sku: 'SP013',
    name: 'Bánh mì sandwich',
    category: 'Bánh kẹo',
    baseUnit: 'Gói',
    units: [
      { unit: 'Gói', factor: 1, price: 15000 },
      { unit: 'Thùng', factor: 12, price: 170000 },
    ],
  },

  // ===== Nhu yếu phẩm =====
  {
    sku: 'SP014',
    name: 'Gạo ST25',
    category: 'Nhu yếu phẩm',
    baseUnit: 'Kg',
    units: [
      { unit: 'Kg', factor: 1, price: 38000 },
      { unit: 'Bao', factor: 5, price: 180000 },
    ],
  },
  {
    sku: 'SP015',
    name: 'Muối i-ốt 1kg',
    category: 'Nhu yếu phẩm',
    baseUnit: 'Gói',
    units: [
      { unit: 'Gói', factor: 1, price: 8000 },
      { unit: 'Bịch', factor: 10, price: 75000 },
    ],
  },
  {
    sku: 'SP016',
    name: 'Đường trắng 1kg',
    category: 'Nhu yếu phẩm',
    baseUnit: 'Gói',
    units: [
      { unit: 'Gói', factor: 1, price: 22000 },
      { unit: 'Bịch', factor: 10, price: 210000 },
    ],
  },
  {
    sku: 'SP017',
    name: 'Bột giặt Omo 3kg',
    category: 'Nhu yếu phẩm',
    baseUnit: 'Bịch',
    units: [
      { unit: 'Bịch', factor: 1, price: 95000 },
      { unit: 'Thùng', factor: 4, price: 360000 },
    ],
  },
  {
    sku: 'SP018',
    name: 'Nước rửa chén Sunlight 750ml',
    category: 'Nhu yếu phẩm',
    baseUnit: 'Chai',
    units: [
      { unit: 'Chai', factor: 1, price: 28000 },
      { unit: 'Thùng', factor: 12, price: 320000 },
    ],
  },
  {
    sku: 'SP019',
    name: 'Giấy vệ sinh 10 cuộn',
    category: 'Nhu yếu phẩm',
    baseUnit: 'Bịch',
    units: [
      { unit: 'Bịch', factor: 1, price: 55000 },
      { unit: 'Thùng', factor: 6, price: 320000 },
    ],
  },
  {
    sku: 'SP020',
    name: 'Khăn giấy',
    category: 'Nhu yếu phẩm',
    baseUnit: 'Bịch',
    units: [
      { unit: 'Bịch', factor: 1, price: 15000 },
      { unit: 'Thùng', factor: 10, price: 140000 },
    ],
  },

  // ===== Văn phòng phẩm =====
  {
    sku: 'SP021',
    name: 'Bút bi Thiên Long TL-027',
    category: 'Văn phòng phẩm',
    baseUnit: 'Cái',
    units: [
      { unit: 'Cái', factor: 1, price: 5000 },
      { unit: 'Hộp', factor: 20, price: 95000 },
    ],
  },
  {
    sku: 'SP022',
    name: 'Bút chì 2B',
    category: 'Văn phòng phẩm',
    baseUnit: 'Cái',
    units: [
      { unit: 'Cái', factor: 1, price: 4000 },
      { unit: 'Hộp', factor: 12, price: 45000 },
    ],
  },
  {
    sku: 'SP023',
    name: 'Vở 200 trang',
    category: 'Văn phòng phẩm',
    baseUnit: 'Quyển',
    units: [
      { unit: 'Quyển', factor: 1, price: 12000 },
      { unit: 'Lốc', factor: 10, price: 115000 },
    ],
  },
  {
    sku: 'SP024',
    name: 'Kéo văn phòng',
    category: 'Văn phòng phẩm',
    baseUnit: 'Cái',
    units: [{ unit: 'Cái', factor: 1, price: 25000 }],
  },
  {
    sku: 'SP025',
    name: 'Băng keo trong',
    category: 'Văn phòng phẩm',
    baseUnit: 'Cuộn',
    units: [
      { unit: 'Cuộn', factor: 1, price: 8000 },
      { unit: 'Lốc', factor: 6, price: 45000 },
    ],
  },
  {
    sku: 'SP026',
    name: 'Gôm tẩy',
    category: 'Văn phòng phẩm',
    baseUnit: 'Cái',
    units: [
      { unit: 'Cái', factor: 1, price: 3000 },
      { unit: 'Hộp', factor: 20, price: 55000 },
    ],
  },
  {
    sku: 'SP027',
    name: 'Thước kẻ 30cm',
    category: 'Văn phòng phẩm',
    baseUnit: 'Cái',
    units: [{ unit: 'Cái', factor: 1, price: 6000 }],
  },

  // ===== Đồ ăn nhanh =====
  {
    sku: 'SP028',
    name: 'Mì Hảo Hảo tôm chua cay',
    category: 'Đồ ăn nhanh',
    baseUnit: 'Gói',
    units: [
      { unit: 'Gói', factor: 1, price: 4500 },
      { unit: 'Thùng', factor: 30, price: 130000 },
    ],
  },
  {
    sku: 'SP029',
    name: 'Xúc xích Vissan',
    category: 'Đồ ăn nhanh',
    baseUnit: 'Cây',
    units: [
      { unit: 'Cây', factor: 1, price: 10000 },
      { unit: 'Lốc', factor: 5, price: 48000 },
    ],
  },
  {
    sku: 'SP030',
    name: 'Sữa Milo hộp',
    category: 'Đồ ăn nhanh',
    baseUnit: 'Hộp',
    units: [
      { unit: 'Hộp', factor: 1, price: 8000 },
      { unit: 'Lốc', factor: 4, price: 31000 },
      { unit: 'Thùng', factor: 24, price: 180000 },
    ],
  },
];
