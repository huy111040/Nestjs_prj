/**
 * Kiểu dữ liệu sự kiện nghiệp vụ phát qua SSE khi chứng từ được tạo hoặc đổi trạng thái.
 */

export type DomainModule =
  | 'requisitions'
  | 'deliveries'
  | 'returns'
  | 'sales'
  | 'stock-imports';

export type DomainAction =
  | 'created'
  | 'approved'
  | 'rejected'
  | 'confirmed'
  | 'cancelled'
  | 'supplemented';

export interface DomainEvent {
  module: DomainModule;
  action: DomainAction;
  id: number;
  code: string;
  storeId?: number | null;
  storeName?: string | null;
  /** Multi-warehouse: kho liên quan tới tài liệu (phục vụ lọc/log theo kho). */
  warehouseId?: number | null;
  actorId: number;
  timestamp: string;
}

