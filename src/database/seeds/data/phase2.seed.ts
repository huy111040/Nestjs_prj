/**
 * Khai báo kiểu dữ liệu và dữ liệu mẫu cho luồng cấp hàng ở giai đoạn 2:
 * đề nghị cấp hàng, phiếu xuất kho và phiếu trả hàng (kèm trạng thái, người
 * duyệt/nhận và số lượng thực nhận của từng dòng).
 */

import { DeliveryStatus } from '../../../common/enums/delivery-status.enum';
import { RequisitionStatus } from '../../../common/enums/requisition-status.enum';
import { ReturnReason } from '../../../common/enums/return-reason.enum';
import { ReturnStatus } from '../../../common/enums/return-status.enum';

export interface RequisitionSeedItem {
  sku: string;
  unit: string;
  quantity: number;
  approvedQuantity?: number;
}

export interface RequisitionSeed {
  codeIndex: number;
  storeCode: string;
  status: RequisitionStatus;
  note?: string;
  rejectReason?: string;
  createdBy: string;
  approvedBy?: string;
  items: RequisitionSeedItem[];
}

export interface DeliverySeedItem {
  sku: string;
  unit: string;
  quantity: number;
  receivedQuantity?: number;
  note?: string;
}

export interface DeliverySeed {
  codeIndex: number;
  requisitionIndex: number;
  storeCode: string;
  parentDeliveryIndex?: number;
  status: DeliveryStatus;
  note?: string;
  createdBy: string;
  approvedBy?: string;
  receivedBy?: string;
  items: DeliverySeedItem[];
}

export interface ReturnSeedItem {
  sku: string;
  unit: string;
  quantity: number;
  receivedQuantity?: number;
}

export interface ReturnSeed {
  codeIndex: number;
  storeCode: string;
  /** Chỉ số phiếu xuất gốc mà phiếu trả này hướng tới (bắt buộc). */
  deliveryIndex: number;
  status: ReturnStatus;
  reason: ReturnReason;
  note?: string;
  rejectReason?: string;
  createdBy: string;
  approvedBy?: string;
  receivedBy?: string;
  items: ReturnSeedItem[];
}

export const requisitionSeeds: RequisitionSeed[] = [
  {
    codeIndex: 1,
    storeCode: 'CH01',
    status: RequisitionStatus.PENDING,
    note: 'Bổ sung hàng cho cuối tuần',
    createdBy: 'ch01',
    items: [
      { sku: 'SP001', unit: 'Thùng', quantity: 2 },
      { sku: 'SP003', unit: 'Thùng', quantity: 3 },
    ],
  },
  {
    codeIndex: 2,
    storeCode: 'CH02',
    status: RequisitionStatus.FULFILLED,
    note: 'Nhập hàng đầu tháng 11',
    createdBy: 'ch02',
    approvedBy: 'khohang',
    items: [
      { sku: 'SP002', unit: 'Thùng', quantity: 2, approvedQuantity: 2 },
      { sku: 'SP004', unit: 'Lốc', quantity: 5, approvedQuantity: 3 },
    ],
  },
  {
    codeIndex: 3,
    storeCode: 'CH03',
    status: RequisitionStatus.FULFILLED,
    note: 'Hàng cho khai trương chi nhánh mới',
    createdBy: 'ch03',
    approvedBy: 'khohang',
    items: [
      { sku: 'SP005', unit: 'Lốc', quantity: 4, approvedQuantity: 4 },
      { sku: 'SP006', unit: 'Thùng', quantity: 2, approvedQuantity: 2 },
    ],
  },
  {
    codeIndex: 4,
    storeCode: 'CH01',
    status: RequisitionStatus.SUPPLEMENT_PENDING,
    note: 'Bổ sung gạo và bánh cho cửa hàng',
    createdBy: 'ch01',
    approvedBy: 'khohang',
    items: [
      { sku: 'SP009', unit: 'Thùng', quantity: 2, approvedQuantity: 2 },
      { sku: 'SP014', unit: 'Bao', quantity: 3, approvedQuantity: 3 },
    ],
  },
  {
    codeIndex: 5,
    storeCode: 'CH02',
    status: RequisitionStatus.REJECTED,
    note: 'Đề nghị nhập bút bi',
    rejectReason: 'Số lượng vượt định mức tháng này, đề nghị giảm còn 2 hộp',
    createdBy: 'ch02',
    approvedBy: 'khohang',
    items: [{ sku: 'SP021', unit: 'Hộp', quantity: 5 }],
  },
  {
    codeIndex: 6,
    storeCode: 'CH03',
    status: RequisitionStatus.IN_TRANSIT,
    note: 'Bổ sung kẹo và muối cho cửa hàng 3',
    createdBy: 'ch03',
    approvedBy: 'khohang',
    items: [
      { sku: 'SP010', unit: 'Thùng', quantity: 1, approvedQuantity: 1 },
      { sku: 'SP015', unit: 'Bịch', quantity: 2, approvedQuantity: 2 },
    ],
  },
  {
    codeIndex: 7,
    storeCode: 'CH03',
    status: RequisitionStatus.FULFILLED,
    note: 'Bổ sung hàng từ kho phụ cho cửa hàng 3',
    createdBy: 'ch03',
    approvedBy: 'kho2',
    items: [
      { sku: 'SP005', unit: 'Lốc', quantity: 2, approvedQuantity: 2 },
      { sku: 'SP006', unit: 'Thùng', quantity: 1, approvedQuantity: 1 },
      { sku: 'SP007', unit: 'Thùng', quantity: 2, approvedQuantity: 2 },
      { sku: 'SP008', unit: 'Thùng', quantity: 2, approvedQuantity: 2 },
    ],
  },
];

export const deliverySeeds: DeliverySeed[] = [
  {
    codeIndex: 1,
    requisitionIndex: 3,
    storeCode: 'CH03',
    status: DeliveryStatus.RECEIVED,
    note: 'Xuất hàng cho cửa hàng 3',
    createdBy: 'khohang',
    approvedBy: 'khohang',
    receivedBy: 'ch03',
    items: [
      { sku: 'SP005', unit: 'Lốc', quantity: 4, receivedQuantity: 4 },
      { sku: 'SP006', unit: 'Thùng', quantity: 2, receivedQuantity: 2 },
    ],
  },
  {
    codeIndex: 2,
    requisitionIndex: 4,
    storeCode: 'CH01',
    status: DeliveryStatus.PARTIALLY_RECEIVED,
    note: 'Xuất hàng cho cửa hàng 1',
    createdBy: 'khohang',
    approvedBy: 'khohang',
    receivedBy: 'ch01',
    items: [
      {
        sku: 'SP009',
        unit: 'Thùng',
        quantity: 2,
        receivedQuantity: 1,
        note: 'Thiếu 1 thùng',
      },
      { sku: 'SP014', unit: 'Bao', quantity: 3, receivedQuantity: 3 },
    ],
  },
  {
    codeIndex: 3,
    requisitionIndex: 4,
    storeCode: 'CH01',
    parentDeliveryIndex: 2,
    status: DeliveryStatus.PENDING,
    note: 'Xuất bổ sung phần thiếu của phiếu xuất trước',
    createdBy: 'khohang',
    items: [{ sku: 'SP009', unit: 'Thùng', quantity: 1 }],
  },
  {
    codeIndex: 4,
    requisitionIndex: 2,
    storeCode: 'CH02',
    status: DeliveryStatus.RECEIVED,
    note: 'Xuất hàng cho cửa hàng 2',
    createdBy: 'khohang',
    approvedBy: 'khohang',
    receivedBy: 'ch02',
    items: [
      { sku: 'SP002', unit: 'Thùng', quantity: 2, receivedQuantity: 2 },
      { sku: 'SP004', unit: 'Lốc', quantity: 3, receivedQuantity: 3 },
    ],
  },
  {
    codeIndex: 5,
    requisitionIndex: 6,
    storeCode: 'CH03',
    status: DeliveryStatus.APPROVED,
    note: 'Xuất hàng cho cửa hàng 3, chờ cửa hàng xác nhận',
    createdBy: 'khohang',
    approvedBy: 'khohang',
    items: [
      { sku: 'SP010', unit: 'Thùng', quantity: 1 },
      { sku: 'SP015', unit: 'Bịch', quantity: 2 },
    ],
  },
  {
    codeIndex: 6,
    requisitionIndex: 7,
    storeCode: 'CH03',
    status: DeliveryStatus.RECEIVED,
    note: 'Kho phụ xuất hàng cho cửa hàng 3',
    createdBy: 'kho2',
    approvedBy: 'kho2',
    receivedBy: 'ch03',
    items: [
      { sku: 'SP005', unit: 'Lốc', quantity: 2, receivedQuantity: 2 },
      { sku: 'SP006', unit: 'Thùng', quantity: 1, receivedQuantity: 1 },
      { sku: 'SP007', unit: 'Thùng', quantity: 2, receivedQuantity: 2 },
      { sku: 'SP008', unit: 'Thùng', quantity: 2, receivedQuantity: 2 },
    ],
  },
];

export const returnSeeds: ReturnSeed[] = [
  {
    codeIndex: 1,
    storeCode: 'CH02',
    deliveryIndex: 4,
    status: ReturnStatus.RECEIVED,
    reason: ReturnReason.DAMAGED,
    note: 'Móp vỏ khi vận chuyển',
    createdBy: 'ch02',
    approvedBy: 'khohang',
    receivedBy: 'khohang',
    items: [{ sku: 'SP002', unit: 'Lon', quantity: 5, receivedQuantity: 5 }],
  },
  {
    codeIndex: 2,
    storeCode: 'CH01',
    deliveryIndex: 2,
    status: ReturnStatus.PENDING,
    reason: ReturnReason.EXCESS,
    note: 'Đặt dư so với nhu cầu',
    createdBy: 'ch01',
    items: [{ sku: 'SP014', unit: 'Bao', quantity: 1 }],
  },
  {
    codeIndex: 3,
    storeCode: 'CH03',
    deliveryIndex: 1,
    status: ReturnStatus.REJECTED,
    reason: ReturnReason.EXPIRED,
    note: 'Hàng cận hạn',
    rejectReason: 'Sản phẩm vẫn còn hạn trên 6 tháng, không đủ điều kiện trả',
    createdBy: 'ch03',
    approvedBy: 'khohang',
    items: [{ sku: 'SP006', unit: 'Hộp', quantity: 1 }],
  },
  {
    codeIndex: 4,
    storeCode: 'CH03',
    deliveryIndex: 6,
    status: ReturnStatus.RECEIVED,
    reason: ReturnReason.EXCESS,
    note: 'Trả lại kho phụ phần dầu ăn đặt dư',
    createdBy: 'ch03',
    approvedBy: 'kho2',
    receivedBy: 'kho2',
    items: [{ sku: 'SP008', unit: 'Thùng', quantity: 1, receivedQuantity: 1 }],
  },
];
