/**
 * Dựng file Word (.docx) cho báo cáo thống kê hoạt động hàng tháng.
 */

import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlignTable,
  WidthType,
} from 'docx';

type AlignValue = (typeof AlignmentType)[keyof typeof AlignmentType];

export interface MonthlyReportData {
  month: string;
  monthLabel: string;
  from: string;
  to: string;
  scopeLabel: string;
  storeAddress?: string;
  /** Phạm vi kho (STEP 9, kế hoạch đa kho): có mặt khi báo cáo lọc theo kho. */
  warehouseId?: number;
  warehouseCode?: string;
  warehouseName?: string;
  isSystemWide: boolean;
  generatedBy: string;
  generatedRoleLabel: string;
  generatedAt: Date;
  lowStockThreshold: number;
  summary: {
    revenue: number;
    salesCount: number;
    soldQuantity: number;
    averageOrderValue: number;
    cancelledSalesCount: number;
    cancelledSalesRevenue: number;
    pendingRequisitions: number;
    pendingDeliveries: number;
    awaitingConfirmation: number;
    pendingReturns: number;
    lowStockCount: number;
  };
  documents: {
    requisitions: {
      total: number;
      fulfilled: number;
      partiallyFulfilled: number;
      rejected: number;
      pending: number;
    };
    deliveries: {
      total: number;
      received: number;
      partiallyReceived: number;
      approved: number;
      pending: number;
    };
    returns: {
      total: number;
      received: number;
      pending: number;
      rejected: number;
    };
    stockImports?: {
      total: number;
      totalBaseQuantity: number;
    };
  };
  revenueByStore: Array<{
    storeId: number;
    storeCode: string;
    storeName: string;
    salesCount: number;
    revenue: number;
    percentage: number;
  }>;
  categoryStructure: Array<{
    categoryId: number;
    categoryName: string;
    quantity: number;
    value: number;
    percentage: number;
  }>;
  topProducts: Array<{
    productId: number;
    sku: string;
    name: string;
    baseUnit: string;
    quantity: number;
    revenue: number;
  }>;
  /** Chi tiết từng dòng hàng của phiếu xuất kho: kho nguồn -> cửa hàng nhận. */
  transferDetails: Array<{
    docCode: string;
    requisitionCode: string | null;
    date: string;
    fromWarehouse: string;
    toStore: string;
    status: string;
    productSku: string;
    productName: string;
    baseUnit: string;
    requestedQuantity: number;
    deliveredQuantity: number;
    receivedQuantity: number;
    completionRate: number;
  }>;
  lowStockItems: Array<{
    locationCode: string;
    locationName: string;
    locationType: string;
    sku: string;
    productName: string;
    baseUnit: string;
    quantity: number;
  }>;
}

interface TableColumnSpec {
  label: string;
  widthPct: number;
  align?: AlignValue;
}

const FONT_NAME = 'Times New Roman';
const COLOR_PRIMARY = '204B3B';
const COLOR_TEXT = '1F2937';
const COLOR_MUTED = '58645A';
const COLOR_BORDER = 'CBD5E1';
const COLOR_ZEBRA = 'F7F8F5';
const COLOR_TOTAL_BG = 'E7F0E8';
const PAGE_CONTENT_TWIPS = 9026;

const TABLE_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
};

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

const CELL_MARGINS = { top: 80, bottom: 80, left: 110, right: 110 };

function formatVnd(value: number) {
  return `${Math.round(Number(value || 0)).toLocaleString('vi-VN')} đ`;
}

function formatQty(value: number) {
  return Number(value || 0).toLocaleString('vi-VN', {
    maximumFractionDigits: 3,
  });
}

function formatPercent(value: number) {
  return `${Number(value || 0).toLocaleString('vi-VN', {
    maximumFractionDigits: 2,
  })}%`;
}

function formatDateVn(isoDate: string) {
  const [year, month, day] = isoDate.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

function formatDateTimeVn(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function textRun(
  text: string,
  options: { bold?: boolean; italics?: boolean; size?: number; color?: string } = {},
) {
  return new TextRun({
    text,
    font: FONT_NAME,
    size: options.size ?? 22,
    bold: options.bold ?? false,
    italics: options.italics ?? false,
    color: options.color ?? COLOR_TEXT,
  });
}

function sectionHeading(title: string) {
  return new Paragraph({
    spacing: { before: 260, after: 120 },
    keepNext: true,
    children: [
      textRun(title, {
        bold: true,
        size: 25,
        color: COLOR_PRIMARY,
      }),
    ],
  });
}

function noteParagraph(text: string) {
  return new Paragraph({
    spacing: { before: 60, after: 100 },
    children: [
      textRun(text, {
        italics: true,
        size: 20,
        color: COLOR_MUTED,
      }),
    ],
  });
}

function buildCell(
  text: string,
  options: {
    widthTwips: number;
    align?: AlignValue;
    bold?: boolean;
    color?: string;
    fill?: string;
    columnSpan?: number;
  },
) {
  return new TableCell({
    width: { size: options.widthTwips, type: WidthType.DXA },
    columnSpan: options.columnSpan,
    verticalAlign: VerticalAlignTable.CENTER,
    margins: CELL_MARGINS,
    shading: options.fill
      ? { type: ShadingType.CLEAR, fill: options.fill, color: 'auto' }
      : undefined,
    children: [
      new Paragraph({
        alignment: options.align ?? AlignmentType.LEFT,
        spacing: { before: 0, after: 0 },
        children: [
          textRun(text, {
            bold: options.bold,
            color: options.color ?? COLOR_TEXT,
            size: 20,
          }),
        ],
      }),
    ],
  });
}

function buildDataTable(
  columns: TableColumnSpec[],
  rows: string[][],
  emptyText: string,
  totalRow?: string[],
) {
  const columnWidths = columns.map((col) =>
    Math.round((col.widthPct / 100) * PAGE_CONTENT_TWIPS),
  );
  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: columns.map((col, idx) =>
      buildCell(col.label, {
        widthTwips: columnWidths[idx],
        align: col.align ?? AlignmentType.LEFT,
        bold: true,
        color: 'FFFFFF',
        fill: COLOR_PRIMARY,
      }),
    ),
  });

  const bodyRows: TableRow[] =
    rows.length === 0
      ? [
          new TableRow({
            cantSplit: true,
            children: [
              buildCell(emptyText, {
                widthTwips: PAGE_CONTENT_TWIPS,
                align: AlignmentType.CENTER,
                color: COLOR_MUTED,
                columnSpan: columns.length,
              }),
            ],
          }),
        ]
      : rows.map(
          (row, rowIndex) =>
            new TableRow({
              cantSplit: true,
              children: columns.map((col, colIndex) =>
                buildCell(row[colIndex] ?? '', {
                  widthTwips: columnWidths[colIndex],
                  align: col.align ?? AlignmentType.LEFT,
                  fill: rowIndex % 2 === 1 ? COLOR_ZEBRA : undefined,
                }),
              ),
            }),
        );

  if (totalRow && rows.length > 0) {
    bodyRows.push(
      new TableRow({
        cantSplit: true,
        children: columns.map((col, colIndex) =>
          buildCell(totalRow[colIndex] ?? '', {
            widthTwips: columnWidths[colIndex],
            align: col.align ?? AlignmentType.LEFT,
            bold: true,
            fill: COLOR_TOTAL_BG,
          }),
        ),
      }),
    );
  }

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    columnWidths,
    borders: TABLE_BORDERS,
    rows: [headerRow, ...bodyRows],
  });
}

function buildMetaTable(data: MonthlyReportData) {
  const leftWidth = 4513;
  const rightWidth = 4513;
  const metaRows: Array<[string, string]> = [
    [
      `Kỳ báo cáo: Tháng ${data.monthLabel} (${formatDateVn(data.from)} – ${formatDateVn(data.to)})`,
      `Phạm vi: ${data.scopeLabel}`,
    ],
    [
      `Người lập: ${data.generatedBy} (${data.generatedRoleLabel})`,
      `Thời điểm xuất: ${formatDateTimeVn(data.generatedAt)}`,
    ],
  ];
  if (data.storeAddress) {
    metaRows.push([`Địa chỉ cửa hàng: ${data.storeAddress}`, '']);
  }
  if (data.warehouseCode && data.warehouseName) {
    // Báo cáo lọc theo kho (STEP 9): ghi rõ kho phạm vi ngay dưới meta chính.
    metaRows.push([
      `Phạm vi kho: ${data.warehouseCode} — ${data.warehouseName}`,
      '',
    ]);
  }

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    columnWidths: [leftWidth, rightWidth],
    borders: NO_BORDERS,
    rows: metaRows.map(
      ([left, right]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: leftWidth, type: WidthType.DXA },
              margins: { top: 30, bottom: 30, left: 0, right: 120 },
              children: [new Paragraph({ children: [textRun(left, { size: 21 })] })],
            }),
            new TableCell({
              width: { size: rightWidth, type: WidthType.DXA },
              margins: { top: 30, bottom: 30, left: 120, right: 0 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [textRun(right, { size: 21 })],
                }),
              ],
            }),
          ],
        }),
    ),
  });
}

function buildSignatureBlock(data: MonthlyReportData) {
  const colWidth = 4513;
  const rightTitle = data.isSystemWide
    ? 'Xác nhận quản lý kho / ban điều hành'
    : 'Cửa hàng trưởng xác nhận';
  const day = String(data.generatedAt.getDate()).padStart(2, '0');
  const month = String(data.generatedAt.getMonth() + 1).padStart(2, '0');
  const year = data.generatedAt.getFullYear();

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    columnWidths: [colWidth, colWidth],
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: colWidth, type: WidthType.DXA },
            margins: { top: 220, bottom: 0, left: 0, right: 120 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [textRun('Người lập báo cáo', { bold: true, size: 22 })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 40, after: 700 },
                children: [textRun('(Ký, ghi rõ họ tên)', { italics: true, size: 20, color: COLOR_MUTED })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [textRun(data.generatedBy, { bold: true, size: 21 })],
              }),
            ],
          }),
          new TableCell({
            width: { size: colWidth, type: WidthType.DXA },
            margins: { top: 220, bottom: 0, left: 120, right: 0 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  textRun(`Ngày ${day} tháng ${month} năm ${year}`, {
                    italics: true,
                    size: 20,
                    color: COLOR_MUTED,
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 40, after: 700 },
                children: [textRun(rightTitle, { bold: true, size: 22 })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [textRun('(Ký, ghi rõ họ tên)', { italics: true, size: 20, color: COLOR_MUTED })],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

const DELIVERY_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đang giao',
  PARTIALLY_RECEIVED: 'Nhận thiếu',
  RECEIVED: 'Nhận đủ',
  CANCELLED: 'Đã huỷ',
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export async function buildMonthlyReportDocx(
  data: MonthlyReportData,
): Promise<Buffer> {
  let sectionNo = 0;
  const nextTitle = (label: string) => `${ROMAN[sectionNo++] ?? sectionNo}. ${label}`;

  const kpiRows: string[][] = [
    [
      'Doanh thu bán hàng (phiếu đã ghi nhận)',
      formatVnd(data.summary.revenue),
      `${formatQty(data.summary.salesCount)} phiếu bán hợp lệ`,
    ],
    [
      'Sản lượng bán ra trong tháng',
      `${formatQty(data.summary.soldQuantity)} ĐVT cơ bản`,
      `Trung bình ${formatVnd(data.summary.averageOrderValue)} / phiếu`,
    ],
    [
      'Phiếu bán đã huỷ trong tháng',
      `${formatQty(data.summary.cancelledSalesCount)} phiếu`,
      `Giá trị huỷ: ${formatVnd(data.summary.cancelledSalesRevenue)}`,
    ],
    [
      'Đề nghị cấp hàng phát sinh trong tháng',
      `${formatQty(data.documents.requisitions.total)} phiếu`,
      `Đủ: ${data.documents.requisitions.fulfilled} · Thiếu/bổ sung: ${data.documents.requisitions.partiallyFulfilled} · Chờ: ${data.documents.requisitions.pending} · Từ chối: ${data.documents.requisitions.rejected}`,
    ],
    [
      'Phiếu xuất kho phát sinh trong tháng',
      `${formatQty(data.documents.deliveries.total)} phiếu`,
      `Nhận đủ: ${data.documents.deliveries.received} · Nhận thiếu: ${data.documents.deliveries.partiallyReceived} · Đang giao: ${data.documents.deliveries.approved} · Chờ duyệt: ${data.documents.deliveries.pending}`,
    ],
    [
      'Phiếu trả hàng về kho trong tháng',
      `${formatQty(data.documents.returns.total)} phiếu`,
      `Kho đã nhận: ${data.documents.returns.received} · Đang xử lý: ${data.documents.returns.pending} · Từ chối: ${data.documents.returns.rejected}`,
    ],
  ];

  if (data.isSystemWide && data.documents.stockImports) {
    kpiRows.push([
      'Phiếu nhập kho trong tháng',
      `${formatQty(data.documents.stockImports.total)} phiếu`,
      `Tổng nhập: ${formatQty(data.documents.stockImports.totalBaseQuantity)} ĐVT cơ bản`,
    ]);
  }

  kpiRows.push([
    `Mặt hàng tồn thấp hiện tại (< ${data.lowStockThreshold} ĐVT cơ bản)`,
    `${formatQty(data.summary.lowStockCount)} dòng tồn`,
    data.isSystemWide
      ? 'Tính gộp các kho và cửa hàng'
      : 'Tại thời điểm xuất báo cáo',
  ]);

  const children: Array<Paragraph | Table> = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        textRun('HỆ THỐNG QUẢN LÝ KHO & CỬA HÀNG TẠP HOÁ (ERP TẠP HOÁ)', {
          bold: true,
          size: 22,
          color: COLOR_MUTED,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 180 },
      children: [
        textRun(`BÁO CÁO THỐNG KÊ HOẠT ĐỘNG THÁNG ${data.monthLabel}`, {
          bold: true,
          size: 32,
          color: COLOR_PRIMARY,
        }),
      ],
    }),
    buildMetaTable(data),
    sectionHeading(nextTitle('Tổng hợp kết quả kinh doanh & luân chuyển trong tháng')),
    buildDataTable(
      [
        { label: 'Chỉ tiêu thống kê', widthPct: 42 },
        { label: 'Số liệu', widthPct: 24, align: AlignmentType.RIGHT },
        { label: 'Chi tiết / Ghi chú', widthPct: 34 },
      ],
      kpiRows,
      'Không có dữ liệu tổng hợp',
    ),
  ];

  if (data.isSystemWide) {
    const totalSales = data.revenueByStore.reduce((s, r) => s + r.salesCount, 0);
    const totalRev = data.revenueByStore.reduce((s, r) => s + r.revenue, 0);
    children.push(sectionHeading(nextTitle('Doanh thu theo cửa hàng trong tháng')));
    children.push(
      buildDataTable(
        [
          { label: 'STT', widthPct: 8, align: AlignmentType.CENTER },
          { label: 'Mã CH', widthPct: 14 },
          { label: 'Tên cửa hàng', widthPct: 34 },
          { label: 'Số phiếu bán', widthPct: 14, align: AlignmentType.RIGHT },
          { label: 'Doanh thu', widthPct: 18, align: AlignmentType.RIGHT },
          { label: 'Tỷ trọng', widthPct: 12, align: AlignmentType.RIGHT },
        ],
        data.revenueByStore.map((row, idx) => [
          String(idx + 1),
          row.storeCode,
          row.storeName,
          formatQty(row.salesCount),
          formatVnd(row.revenue),
          formatPercent(row.percentage),
        ]),
        'Chưa có cửa hàng hoặc phát sinh doanh thu trong tháng',
        [
          '',
          '',
          'Tổng cộng',
          formatQty(totalSales),
          formatVnd(totalRev),
          totalRev > 0 ? '100%' : '0%',
        ],
      ),
    );
  }

  const totalCatQty = data.categoryStructure.reduce((s, r) => s + r.quantity, 0);
  const totalCatVal = data.categoryStructure.reduce((s, r) => s + r.value, 0);
  children.push(sectionHeading(nextTitle('Cơ cấu nhóm hàng xuất kho trong tháng')));
  children.push(
    buildDataTable(
      [
        { label: 'STT', widthPct: 8, align: AlignmentType.CENTER },
        { label: 'Nhóm hàng', widthPct: 40 },
        { label: 'SL xuất (ĐVT cơ bản)', widthPct: 20, align: AlignmentType.RIGHT },
        { label: 'Giá trị ước tính', widthPct: 20, align: AlignmentType.RIGHT },
        { label: 'Tỷ trọng', widthPct: 12, align: AlignmentType.RIGHT },
      ],
      data.categoryStructure.map((row, idx) => [
        String(idx + 1),
        row.categoryName,
        formatQty(row.quantity),
        formatVnd(row.value),
        formatPercent(row.percentage),
      ]),
      'Chưa có dữ liệu xuất kho trong tháng',
      ['', 'Tổng cộng', formatQty(totalCatQty), formatVnd(totalCatVal), totalCatVal > 0 ? '100%' : '0%'],
    ),
  );

  children.push(sectionHeading(nextTitle('Top sản phẩm bán chạy trong tháng (theo doanh thu)')));
  children.push(
    buildDataTable(
      [
        { label: 'STT', widthPct: 8, align: AlignmentType.CENTER },
        { label: 'Mã SKU', widthPct: 14 },
        { label: 'Tên sản phẩm', widthPct: 34 },
        { label: 'ĐVT cơ bản', widthPct: 12 },
        { label: 'Số lượng bán', widthPct: 14, align: AlignmentType.RIGHT },
        { label: 'Doanh thu', widthPct: 18, align: AlignmentType.RIGHT },
      ],
      data.topProducts.map((row, idx) => [
        String(idx + 1),
        row.sku,
        row.name,
        row.baseUnit,
        formatQty(row.quantity),
        formatVnd(row.revenue),
      ]),
      'Chưa có sản phẩm nào được bán trong tháng',
    ),
  );

  const totalRequested = data.transferDetails.reduce(
    (sum, row) => sum + row.requestedQuantity,
    0,
  );
  const totalDelivered = data.transferDetails.reduce(
    (sum, row) => sum + row.deliveredQuantity,
    0,
  );
  const totalReceived = data.transferDetails.reduce(
    (sum, row) => sum + row.receivedQuantity,
    0,
  );
  children.push(
    sectionHeading(
      nextTitle('Chi tiết luân chuyển vật tư từ kho đến cửa hàng theo phiếu'),
    ),
  );
  children.push(
    noteParagraph(
      'Số lượng yêu cầu lấy từ phiếu đề nghị tương ứng; đã giao/đã nhận tính trên ĐVT cơ bản. Tỷ lệ hoàn thành = đã nhận / đã giao.',
    ),
  );
  children.push(
    buildDataTable(
      [
        { label: 'STT', widthPct: 5, align: AlignmentType.CENTER },
        { label: 'Ngày', widthPct: 8 },
        { label: 'Phiếu xuất / Đề nghị', widthPct: 15 },
        { label: 'Từ kho → Cửa hàng', widthPct: 17 },
        { label: 'Trạng thái', widthPct: 10 },
        { label: 'Sản phẩm (SKU)', widthPct: 17 },
        { label: 'Yêu cầu', widthPct: 8, align: AlignmentType.RIGHT },
        { label: 'Đã giao', widthPct: 7, align: AlignmentType.RIGHT },
        { label: 'Đã nhận', widthPct: 7, align: AlignmentType.RIGHT },
        { label: 'Tỷ lệ', widthPct: 6, align: AlignmentType.RIGHT },
      ],
      data.transferDetails.map((row, idx) => {
        const productLabel =
          row.productSku === '—'
            ? row.productName
            : `${row.productSku} — ${row.productName}`;
        return [
          String(idx + 1),
          formatDateVn(row.date),
          row.requisitionCode
            ? `${row.docCode} / ${row.requisitionCode}`
            : row.docCode,
          `${row.fromWarehouse} → ${row.toStore}`,
          DELIVERY_STATUS_LABELS[row.status] ?? row.status,
          productLabel,
          formatQty(row.requestedQuantity),
          formatQty(row.deliveredQuantity),
          formatQty(row.receivedQuantity),
          formatPercent(row.completionRate),
        ];
      }),
      'Không có phiếu luân chuyển vật tư nào phát sinh trong tháng',
      [
        '',
        '',
        '',
        '',
        '',
        'Tổng cộng',
        formatQty(totalRequested),
        formatQty(totalDelivered),
        formatQty(totalReceived),
        formatPercent(
          totalDelivered > 0 ? (totalReceived / totalDelivered) * 100 : 0,
        ),
      ],
    ),
  );

  children.push(
    sectionHeading(
      nextTitle(`Cảnh báo tồn kho thấp (< ${data.lowStockThreshold} ĐVT cơ bản)`),
    ),
  );
  children.push(
    noteParagraph(
      data.isSystemWide
        ? 'Số liệu tồn kho được chụp tại thời điểm xuất báo cáo, bao gồm cả các kho và cửa hàng.'
        : 'Số liệu tồn kho của cửa hàng được chụp tại thời điểm xuất báo cáo.',
    ),
  );

  if (data.isSystemWide) {
    children.push(
      buildDataTable(
        [
          { label: 'STT', widthPct: 7, align: AlignmentType.CENTER },
          { label: 'Địa điểm', widthPct: 24 },
          { label: 'Loại', widthPct: 12 },
          { label: 'Mã SKU', widthPct: 12 },
          { label: 'Sản phẩm', widthPct: 23 },
          { label: 'Số lượng', widthPct: 11, align: AlignmentType.RIGHT },
          { label: 'ĐVT cơ bản', widthPct: 11 },
        ],
        data.lowStockItems.map((row, idx) => [
          String(idx + 1),
          `${row.locationCode} — ${row.locationName}`,
          row.locationType === 'WAREHOUSE' ? 'Kho TT' : 'Cửa hàng',
          row.sku,
          row.productName,
          formatQty(row.quantity),
          row.baseUnit,
        ]),
        'Không có mặt hàng nào dưới ngưỡng tồn thấp',
      ),
    );
  } else {
    children.push(
      buildDataTable(
        [
          { label: 'STT', widthPct: 8, align: AlignmentType.CENTER },
          { label: 'Mã SKU', widthPct: 16 },
          { label: 'Sản phẩm', widthPct: 42 },
          { label: 'Số lượng', widthPct: 16, align: AlignmentType.RIGHT },
          { label: 'ĐVT cơ bản', widthPct: 18 },
        ],
        data.lowStockItems.map((row, idx) => [
          String(idx + 1),
          row.sku,
          row.productName,
          formatQty(row.quantity),
          row.baseUnit,
        ]),
        'Không có mặt hàng nào dưới ngưỡng tồn thấp tại cửa hàng',
      ),
    );
  }

  children.push(buildSignatureBlock(data));

  const document = new Document({
    creator: 'ERP Tạp hoá',
    title: `Báo cáo thống kê tháng ${data.monthLabel}`,
    description: `Báo cáo hoạt động kinh doanh và tồn kho tháng ${data.monthLabel}`,
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(document);
}
