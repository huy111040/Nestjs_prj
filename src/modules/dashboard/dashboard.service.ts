/**
 * Tính số liệu dashboard bằng truy vấn tổng hợp SQL.
 *
 * Doanh thu và sản lượng chỉ tính phiếu RECORDED, đếm số phiếu đang chờ xử lý,
 * đếm mặt hàng dưới ngưỡng tồn thấp (20) và ép phạm vi cửa hàng theo vai trò.
 */

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ObjectLiteral, Repository, SelectQueryBuilder } from 'typeorm';
import { DeliveryStatus } from '../../common/enums/delivery-status.enum';
import { LocationType } from '../../common/enums/location-type.enum';
import { RequisitionStatus } from '../../common/enums/requisition-status.enum';
import { ReturnStatus } from '../../common/enums/return-status.enum';
import { Role } from '../../common/enums/role.enum';
import { SaleStatus } from '../../common/enums/sale-status.enum';
import { AuthUser } from '../../decorators/current-user.decorator';
import { Delivery } from '../../entities/delivery.entity';
import { Inventory } from '../../entities/inventory.entity';
import { Location } from '../../entities/location.entity';
import { Requisition } from '../../entities/requisition.entity';
import { SaleItem } from '../../entities/sale-item.entity';
import { Sale } from '../../entities/sale.entity';
import { StockImportItem } from '../../entities/stock-import-item.entity';
import { StockImport } from '../../entities/stock-import.entity';
import { StockReturn } from '../../entities/stock-return.entity';
import {
  buildMonthlyReportDocx,
  MonthlyReportData,
} from './dashboard-word-report.builder';
import {
  ExportDashboardWordDto,
  QueryDashboardDto,
  QueryRevenueTrendDto,
  QueryTopProductsDto,
} from './dto/query-dashboard.dto';

const LOW_STOCK_THRESHOLD = 20;
const ROLE_LABELS_VI: Record<Role, string> = {
  [Role.ADMIN]: 'Quản trị viên',
  [Role.WAREHOUSE_MANAGER]: 'Quản lý kho',
  [Role.STORE_MANAGER]: 'Cửa hàng trưởng',
  [Role.STORE_STAFF]: 'Nhân viên bán hàng',
};

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Sale)
    private readonly saleRepository: Repository<Sale>,
    @InjectRepository(SaleItem)
    private readonly saleItemRepository: Repository<SaleItem>,
    @InjectRepository(Delivery)
    private readonly deliveryRepository: Repository<Delivery>,
    @InjectRepository(Requisition)
    private readonly requisitionRepository: Repository<Requisition>,
    @InjectRepository(StockReturn)
    private readonly returnRepository: Repository<StockReturn>,
    @InjectRepository(Inventory)
    private readonly inventoryRepository: Repository<Inventory>,
    @InjectRepository(Location)
    private readonly locationRepository: Repository<Location>,
    @InjectRepository(StockImport)
    private readonly stockImportRepository: Repository<StockImport>,
    @InjectRepository(StockImportItem)
    private readonly stockImportItemRepository: Repository<StockImportItem>,
  ) {}

  /**
   * Tổng hợp số liệu dashboard cho toàn hệ thống hoặc cửa hàng hiện tại.
   * STORE_MANAGER chỉ nhận dữ liệu cửa hàng được gán, dù request có truyền storeId khác;
   * các số liệu sales và inventory được tính theo trạng thái RECORDED hoặc ngưỡng tồn thấp.
   */
  async summary(query: QueryDashboardDto, user: AuthUser) {
    const storeId = this.resolveStoreId(query.storeId, user);
    const warehouse = await this.resolveWarehouseScope(user, query.warehouseId);
    const warehouseId = warehouse?.id;

    const saleQb = this.saleRepository
      .createQueryBuilder('sale')
      .select('COALESCE(SUM(sale.totalRevenue), 0)', 'revenue')
      .addSelect('COUNT(sale.id)', 'salesCount')
      .where('sale.status = :status', { status: SaleStatus.RECORDED });
    this.applySaleFilters(saleQb, storeId, query.from, query.to, warehouseId);

    const quantityQb = this.saleItemRepository
      .createQueryBuilder('item')
      .innerJoin('item.sale', 'sale')
      .select('COALESCE(SUM(item.baseQuantity), 0)', 'soldQuantity')
      .where('sale.status = :status', { status: SaleStatus.RECORDED });
    this.applySaleFilters(quantityQb, storeId, query.from, query.to, warehouseId);

    const requisitionQb = this.requisitionRepository
      .createQueryBuilder('requisition')
      .where('requisition.status = :status', {
        status: RequisitionStatus.PENDING,
      });
    const deliveryQb = this.deliveryRepository
      .createQueryBuilder('delivery')
      .where('delivery.status = :status', {
        status: DeliveryStatus.PENDING,
      });
    const confirmQb = this.deliveryRepository
      .createQueryBuilder('delivery')
      .where('delivery.status = :status', {
        status: DeliveryStatus.APPROVED,
      });
    const returnQb = this.returnRepository
      .createQueryBuilder('stockReturn')
      .where('stockReturn.status = :status', {
        status: ReturnStatus.PENDING,
      });
    const lowStockQb = this.inventoryRepository
      .createQueryBuilder('inventory')
      .where('inventory.quantity < :threshold', {
        threshold: LOW_STOCK_THRESHOLD,
      });

    if (storeId) {
      requisitionQb.andWhere('requisition.storeId = :storeId', { storeId });
      deliveryQb.andWhere('delivery.storeId = :storeId', { storeId });
      confirmQb.andWhere('delivery.storeId = :storeId', { storeId });
      returnQb.andWhere('stockReturn.storeId = :storeId', { storeId });
      lowStockQb.andWhere('inventory.locationId = :storeId', { storeId });
    }
    if (warehouseId !== undefined) {
      requisitionQb.andWhere('requisition.warehouseId = :warehouseId', {
        warehouseId,
      });
      deliveryQb.andWhere('delivery.warehouseId = :warehouseId', {
        warehouseId,
      });
      confirmQb.andWhere('delivery.warehouseId = :warehouseId', {
        warehouseId,
      });
      returnQb.andWhere('stockReturn.warehouseId = :warehouseId', {
        warehouseId,
      });
      // Tồn kho thấp theo kho: inventory.locationId chính là id của kho đó.
      // Khi lọc đồng thời storeId và warehouseId thì storeId thắng (kế hoạch
      // STEP 9): một location không thể vừa là store vừa là kho, nên gộp cả
      // hai điều kiện locationId sẽ luôn trả về rỗng.
      if (!storeId) {
        lowStockQb.andWhere('inventory.locationId = :warehouseId', {
          warehouseId,
        });
      }
    }

    const [saleRaw, quantityRaw, pendingRequisitions, pendingDeliveries, awaitingConfirmation, pendingReturns, lowStockCount] =
      await Promise.all([
        saleQb.getRawOne(),
        quantityQb.getRawOne(),
        requisitionQb.getCount(),
        deliveryQb.getCount(),
        confirmQb.getCount(),
        returnQb.getCount(),
        lowStockQb.getCount(),
      ]);

    return {
      revenue: Number(saleRaw?.revenue ?? 0),
      salesCount: Number(saleRaw?.salesCount ?? 0),
      soldQuantity: Number(quantityRaw?.soldQuantity ?? 0),
      pendingRequisitions,
      pendingDeliveries,
      awaitingConfirmation,
      pendingReturns,
      lowStockCount,
      lowStockThreshold: LOW_STOCK_THRESHOLD,
    };
  }

  async revenueByStore(query: QueryDashboardDto, user: AuthUser) {
    const storeId = this.resolveStoreId(query.storeId, user);
    const warehouse = await this.resolveWarehouseScope(user, query.warehouseId);

    const qb = this.saleRepository
      .createQueryBuilder('sale')
      .innerJoin('sale.store', 'store')
      .select('store.id', 'storeId')
      .addSelect('store.code', 'storeCode')
      .addSelect('store.name', 'storeName')
      .addSelect('COALESCE(SUM(sale.totalRevenue), 0)', 'revenue')
      .addSelect('COUNT(sale.id)', 'salesCount')
      .where('sale.status = :status', { status: SaleStatus.RECORDED });
    this.applySaleFilters(qb, storeId, query.from, query.to);
    if (warehouse) {
      // Danh sách cửa hàng chỉ gồm những store thuộc kho đang lọc.
      qb.andWhere('store.warehouseId = :warehouseId', {
        warehouseId: warehouse.id,
      });
    }

    const rows = await qb
      .groupBy('store.id')
      .addGroupBy('store.code')
      .addGroupBy('store.name')
      .orderBy('revenue', 'DESC')
      .getRawMany();

    return rows.map((row) => ({
      storeId: Number(row.storeId),
      storeCode: row.storeCode,
      storeName: row.storeName,
      revenue: Number(row.revenue),
      salesCount: Number(row.salesCount),
    }));
  }

  async revenueTrend(query: QueryRevenueTrendDto, user: AuthUser) {
    const storeId = this.resolveStoreId(query.storeId, user);
    const warehouse = await this.resolveWarehouseScope(user, query.warehouseId);
    const groupBy = query.groupBy ?? 'month';
    const format = groupBy === 'day' ? '%Y-%m-%d' : '%Y-%m';

    const qb = this.saleRepository
      .createQueryBuilder('sale')
      .select(`DATE_FORMAT(sale.saleDate, '${format}')`, 'period')
      .addSelect('COALESCE(SUM(sale.totalRevenue), 0)', 'revenue')
      .addSelect('COUNT(sale.id)', 'salesCount')
      .where('sale.status = :status', { status: SaleStatus.RECORDED });
    this.applySaleFilters(
      qb,
      storeId,
      query.from,
      query.to,
      warehouse?.id,
    );

    const rows = await qb
      .groupBy('period')
      .orderBy('period', 'ASC')
      .getRawMany();

    return rows.map((row) => ({
      period: row.period,
      revenue: Number(row.revenue),
      salesCount: Number(row.salesCount),
    }));
  }

  async categoryStructure(query: QueryDashboardDto, user: AuthUser) {
    const storeId = this.resolveStoreId(query.storeId, user);
    const warehouse = await this.resolveWarehouseScope(user, query.warehouseId);

    const qb = this.deliveryRepository
      .createQueryBuilder('delivery')
      .innerJoin('delivery.items', 'item')
      .innerJoin('item.product', 'product')
      .innerJoin('product.category', 'category')
      .innerJoin(
        'product.productUnits',
        'baseProductUnit',
        'baseProductUnit.unitId = product.baseUnitId',
      )
      .select('category.id', 'categoryId')
      .addSelect('category.name', 'categoryName')
      .addSelect('COALESCE(SUM(item.baseQuantity), 0)', 'quantity')
      .addSelect(
        'COALESCE(SUM(item.baseQuantity * baseProductUnit.price), 0)',
        'value',
      )
      .where('delivery.status IN (:...statuses)', {
        statuses: [
          DeliveryStatus.APPROVED,
          DeliveryStatus.PARTIALLY_RECEIVED,
          DeliveryStatus.RECEIVED,
        ],
      });

    if (storeId) {
      qb.andWhere('delivery.storeId = :storeId', { storeId });
    }
    if (warehouse) {
      qb.andWhere('delivery.warehouseId = :warehouseId', {
        warehouseId: warehouse.id,
      });
    }
    if (query.from) {
      qb.andWhere('delivery.createdAt >= :from', {
        from: this.startOfDay(query.from),
      });
    }
    if (query.to) {
      qb.andWhere('delivery.createdAt <= :to', {
        to: this.endOfDay(query.to),
      });
    }

    const rows = await qb
      .groupBy('category.id')
      .addGroupBy('category.name')
      .orderBy('value', 'DESC')
      .getRawMany();

    const totalValue = rows.reduce((sum, row) => sum + Number(row.value), 0);

    return rows.map((row) => {
      const value = Number(row.value);
      return {
        categoryId: Number(row.categoryId),
        categoryName: row.categoryName,
        quantity: Number(row.quantity),
        value,
        percentage:
          totalValue > 0
            ? Math.round((value / totalValue) * 10000) / 100
            : 0,
      };
    });
  }

  async topProducts(query: QueryTopProductsDto, user: AuthUser) {
    const storeId = this.resolveStoreId(query.storeId, user);
    const warehouse = await this.resolveWarehouseScope(user, query.warehouseId);
    const limit = query.limit ?? 10;
    const orderBy = query.orderBy ?? 'revenue';

    const qb = this.saleItemRepository
      .createQueryBuilder('item')
      .innerJoin('item.sale', 'sale')
      .innerJoin('item.product', 'product')
      .innerJoin('product.baseUnit', 'baseUnit')
      .select('product.id', 'productId')
      .addSelect('product.sku', 'sku')
      .addSelect('product.name', 'name')
      .addSelect('baseUnit.name', 'baseUnit')
      .addSelect('COALESCE(SUM(item.baseQuantity), 0)', 'quantity')
      .addSelect('COALESCE(SUM(item.revenue), 0)', 'revenue')
      .where('sale.status = :status', { status: SaleStatus.RECORDED });
    this.applySaleFilters(qb, storeId, query.from, query.to, warehouse?.id);

    const rows = await qb
      .groupBy('product.id')
      .addGroupBy('product.sku')
      .addGroupBy('product.name')
      .addGroupBy('baseUnit.name')
      .orderBy(orderBy, 'DESC')
      .limit(limit)
      .getRawMany();

    return rows.map((row) => ({
      productId: Number(row.productId),
      sku: row.sku,
      name: row.name,
      baseUnit: row.baseUnit,
      quantity: Number(row.quantity),
      revenue: Number(row.revenue),
    }));
  }

  /**
   * Tổng hợp dữ liệu báo cáo thống kê theo tháng (`YYYY-MM`).
   * ADMIN / WAREHOUSE_MANAGER xuất toàn bộ cửa hàng (gộp các kho ở tồn kho),
   * lọc theo kho (`warehouseId`) hoặc 1 cửa hàng; STORE_MANAGER bị khoá cứng
   * theo cửa hàng được gán.
   */
  async getMonthlyReportData(
    query: ExportDashboardWordDto,
    user: AuthUser,
  ): Promise<MonthlyReportData> {
    const storeId = this.resolveStoreId(query.storeId, user);
    const warehouse = await this.resolveWarehouseScope(user, query.warehouseId);
    const warehouseId = warehouse?.id;
    const month = this.resolveReportMonth(query.month);
    const [yearStr, monthStr] = month.split('-');
    const year = Number(yearStr);
    const monthNum = Number(monthStr);
    const lastDay = new Date(year, monthNum, 0).getDate();
    const from = `${yearStr}-${monthStr}-01`;
    const to = `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`;
    const startAt = this.startOfDay(from);
    const endAt = this.endOfDay(to);

    let storeLocation: Location | null = null;
    if (storeId !== undefined) {
      storeLocation = await this.locationRepository.findOneBy({ id: storeId });
      if (!storeLocation) {
        throw new NotFoundException('Không tìm thấy cửa hàng');
      }
      if (storeLocation.type !== LocationType.STORE) {
        throw new BadRequestException(
          'Chỉ hỗ trợ xuất báo cáo riêng theo từng cửa hàng',
        );
      }
    }

    const cancelledQb = this.saleRepository
      .createQueryBuilder('sale')
      .select('COUNT(sale.id)', 'count')
      .addSelect('COALESCE(SUM(sale.totalRevenue), 0)', 'revenue')
      .where('sale.status = :status', { status: SaleStatus.CANCELLED });
    this.applySaleFilters(cancelledQb, storeId, from, to, warehouseId);

    const lowStockQb = this.inventoryRepository
      .createQueryBuilder('inventory')
      .innerJoin('inventory.location', 'location')
      .innerJoin('inventory.product', 'product')
      .innerJoin('product.baseUnit', 'baseUnit')
      .select('location.code', 'locationCode')
      .addSelect('location.name', 'locationName')
      .addSelect('location.type', 'locationType')
      .addSelect('product.sku', 'sku')
      .addSelect('product.name', 'productName')
      .addSelect('baseUnit.name', 'baseUnit')
      .addSelect('inventory.quantity', 'quantity')
      .where('inventory.quantity < :threshold', {
        threshold: LOW_STOCK_THRESHOLD,
      })
      .orderBy(
        `CASE WHEN location.type = '${LocationType.WAREHOUSE}' THEN 0 ELSE 1 END`,
        'ASC',
      )
      .addOrderBy('location.code', 'ASC')
      .addOrderBy('inventory.quantity', 'ASC')
      .limit(100);
    // storeId thắng khi lọc đồng thời cả hai (kế hoạch STEP 9): một location
    // không thể vừa là store vừa là kho, gộp cả hai điều kiện sẽ luôn rỗng.
    if (storeId !== undefined) {
      lowStockQb.andWhere('inventory.locationId = :storeId', { storeId });
    } else if (warehouseId !== undefined) {
      lowStockQb.andWhere('inventory.locationId = :warehouseId', {
        warehouseId,
      });
    }

    const [
      summary,
      cancelledRaw,
      reqCounts,
      delCounts,
      retCounts,
      categoryStructure,
      topProducts,
      lowStockRows,
      rawStoreRevenue,
      activeStores,
      stockImportsSummary,
      transferDetails,
    ] = await Promise.all([
      this.summary({ from, to, storeId, warehouseId }, user),
      cancelledQb.getRawOne(),
      this.countDocumentStatuses(
        this.requisitionRepository,
        storeId,
        startAt,
        endAt,
        warehouseId,
      ),
      this.countDocumentStatuses(
        this.deliveryRepository,
        storeId,
        startAt,
        endAt,
        warehouseId,
      ),
      this.countDocumentStatuses(
        this.returnRepository,
        storeId,
        startAt,
        endAt,
        warehouseId,
      ),
      this.categoryStructure({ from, to, storeId, warehouseId }, user),
      this.topProducts(
        { from, to, storeId, warehouseId, limit: 10, orderBy: 'revenue' },
        user,
      ),
      lowStockQb.getRawMany(),
      storeId === undefined
        ? this.revenueByStore({ from, to, warehouseId }, user)
        : Promise.resolve([]),
      storeId === undefined
        ? this.locationRepository.find({
            where: {
              type: LocationType.STORE,
              isActive: true,
              ...(warehouse ? { warehouseId: warehouse.id } : {}),
            },
            order: { code: 'ASC' },
          })
        : Promise.resolve([]),
      storeId === undefined
        ? this.getMonthlyStockImports(startAt, endAt, warehouseId)
        : Promise.resolve(undefined),
      this.getMonthlyTransferDetails(storeId, startAt, endAt, warehouseId),
    ]);

    const revenueByStore =
      storeId === undefined
        ? this.mergeStoreRevenue(activeStores, rawStoreRevenue)
        : [];

    const reqValues = Object.values(reqCounts);
    const delValues = Object.values(delCounts);
    const retValues = Object.values(retCounts);

    return {
      month,
      monthLabel: `${monthStr}/${yearStr}`,
      from,
      to,
      // Khi lọc đồng thời storeId và warehouseId thì storeId thắng (báo cáo
      // theo cửa hàng có ý nghĩa cụ thể hơn); ghi chú tại đây theo kế hoạch.
      scopeLabel: storeLocation
        ? `${storeLocation.code} — ${storeLocation.name}`
        : warehouse
          ? `${warehouse.code} — ${warehouse.name}`
          : 'Toàn hệ thống (Tất cả cửa hàng & kho)',
      storeAddress: storeLocation?.address || undefined,
      warehouseId,
      warehouseCode: warehouse?.code,
      warehouseName: warehouse?.name,
      isSystemWide: storeId === undefined && warehouseId === undefined,
      generatedBy: user.fullName || user.username,
      generatedRoleLabel: ROLE_LABELS_VI[user.role] ?? user.role,
      generatedAt: new Date(),
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      summary: {
        revenue: summary.revenue,
        salesCount: summary.salesCount,
        soldQuantity: summary.soldQuantity,
        averageOrderValue:
          summary.salesCount > 0 ? summary.revenue / summary.salesCount : 0,
        cancelledSalesCount: Number(cancelledRaw?.count ?? 0),
        cancelledSalesRevenue: Number(cancelledRaw?.revenue ?? 0),
        pendingRequisitions: summary.pendingRequisitions,
        pendingDeliveries: summary.pendingDeliveries,
        awaitingConfirmation: summary.awaitingConfirmation,
        pendingReturns: summary.pendingReturns,
        lowStockCount: summary.lowStockCount,
      },
      documents: {
        requisitions: {
          total: reqValues.reduce((sum, n) => sum + n, 0),
          fulfilled: reqCounts[RequisitionStatus.FULFILLED] ?? 0,
          partiallyFulfilled:
            (reqCounts[RequisitionStatus.PARTIALLY_FULFILLED] ?? 0) +
            (reqCounts[RequisitionStatus.SUPPLEMENT_PENDING] ?? 0),
          rejected: reqCounts[RequisitionStatus.REJECTED] ?? 0,
          pending: reqCounts[RequisitionStatus.PENDING] ?? 0,
        },
        deliveries: {
          total: delValues.reduce((sum, n) => sum + n, 0),
          received: delCounts[DeliveryStatus.RECEIVED] ?? 0,
          partiallyReceived: delCounts[DeliveryStatus.PARTIALLY_RECEIVED] ?? 0,
          approved: delCounts[DeliveryStatus.APPROVED] ?? 0,
          pending: delCounts[DeliveryStatus.PENDING] ?? 0,
        },
        returns: {
          total: retValues.reduce((sum, n) => sum + n, 0),
          received: retCounts[ReturnStatus.RECEIVED] ?? 0,
          pending:
            (retCounts[ReturnStatus.PENDING] ?? 0) +
            (retCounts[ReturnStatus.APPROVED] ?? 0),
          rejected: retCounts[ReturnStatus.REJECTED] ?? 0,
        },
        stockImports: stockImportsSummary,
      },
      revenueByStore,
      categoryStructure,
      topProducts,
      transferDetails,
      lowStockItems: lowStockRows.map((row) => ({
        locationCode: row.locationCode,
        locationName: row.locationName,
        locationType: row.locationType,
        sku: row.sku,
        productName: row.productName,
        baseUnit: row.baseUnit,
        quantity: Number(row.quantity),
      })),
    };
  }

  async exportWordReport(query: ExportDashboardWordDto, user: AuthUser) {
    const data = await this.getMonthlyReportData(query, user);
    const buffer = await buildMonthlyReportDocx(data);
    const scopeSlug = data.isSystemWide
      ? 'toan-he-thong'
      : data.scopeLabel.split('—')[0].trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');

    return {
      buffer,
      filename: `bao-cao-thong-ke-${data.month}-${scopeSlug}.docx`,
    };
  }

  private async countDocumentStatuses<T extends ObjectLiteral>(
    repository: Repository<T>,
    storeId: number | undefined,
    startAt: Date,
    endAt: Date,
    warehouseId?: number,
  ): Promise<Record<string, number>> {
    const qb = repository
      .createQueryBuilder('doc')
      .select('doc.status', 'status')
      .addSelect('COUNT(doc.id)', 'total')
      .where('doc.createdAt >= :startAt', { startAt })
      .andWhere('doc.createdAt <= :endAt', { endAt });
    if (storeId !== undefined) {
      qb.andWhere('doc.storeId = :storeId', { storeId });
    }
    // Requisition/Delivery/StockReturn đều mang warehouseId từ STEP 2 trở đi.
    if (warehouseId !== undefined) {
      qb.andWhere('doc.warehouseId = :warehouseId', { warehouseId });
    }
    const rows = await qb.groupBy('doc.status').getRawMany();
    const counts: Record<string, number> = {};
    for (const row of rows) {
      counts[row.status] = Number(row.total);
    }
    return counts;
  }

  private async getMonthlyStockImports(
    startAt: Date,
    endAt: Date,
    warehouseId?: number,
  ) {
    const countQb = this.stockImportRepository
      .createQueryBuilder('imp')
      .where('imp.createdAt >= :startAt', { startAt })
      .andWhere('imp.createdAt <= :endAt', { endAt });
    const qtyQb = this.stockImportItemRepository
      .createQueryBuilder('item')
      .innerJoin('item.stockImport', 'imp')
      .select('COALESCE(SUM(item.baseQuantity), 0)', 'totalBaseQuantity')
      .where('imp.createdAt >= :startAt', { startAt })
      .andWhere('imp.createdAt <= :endAt', { endAt });
    if (warehouseId !== undefined) {
      // Phiếu nhập chỉ tính khi nhập vào đúng kho đang lọc.
      countQb.andWhere('imp.locationId = :warehouseId', { warehouseId });
      qtyQb.andWhere('imp.locationId = :warehouseId', { warehouseId });
    }
    const [total, qtyRaw] = await Promise.all([
      countQb.getCount(),
      qtyQb.getRawOne(),
    ]);
    return {
      total,
      totalBaseQuantity: Number(qtyRaw?.totalBaseQuantity ?? 0),
    };
  }

  /**
   * Chi tiết luân chuyển theo từng dòng hàng của phiếu xuất kho trong kỳ.
   * Dùng chung phạm vi kỳ/cửa hàng với countDocumentStatuses để phần chi tiết
   * khớp với số liệu đã được tổng hợp ở bảng KPI của báo cáo Word.
   */
  private async getMonthlyTransferDetails(
    storeId: number | undefined,
    startAt: Date,
    endAt: Date,
    warehouseId?: number,
  ): Promise<MonthlyReportData['transferDetails']> {
    const qb = this.deliveryRepository
      .createQueryBuilder('delivery')
      .innerJoin('delivery.warehouse', 'warehouse')
      .innerJoin('delivery.store', 'store')
      .leftJoin('delivery.requisition', 'requisition')
      .leftJoin('delivery.items', 'item')
      .leftJoin('item.product', 'product')
      .leftJoin('product.baseUnit', 'baseUnit')
      .leftJoin(
        'requisition.items',
        'reqItem',
        'reqItem.productId = item.productId AND reqItem.requisitionId = delivery.requisitionId',
      )
      .select('delivery.code', 'deliveryCode')
      .addSelect('delivery.createdAt', 'deliveryDate')
      .addSelect('delivery.status', 'deliveryStatus')
      .addSelect('requisition.code', 'requisitionCode')
      .addSelect('warehouse.code', 'warehouseCode')
      .addSelect('warehouse.name', 'warehouseName')
      .addSelect('store.code', 'storeCode')
      .addSelect('store.name', 'storeName')
      .addSelect('product.sku', 'productSku')
      .addSelect('product.name', 'productName')
      .addSelect('baseUnit.name', 'baseUnit')
      .addSelect('item.baseQuantity', 'deliveredBaseQuantity')
      .addSelect('item.receivedBaseQuantity', 'receivedBaseQuantity')
      .addSelect('reqItem.baseQuantity', 'requestedBaseQuantity')
      .where('delivery.createdAt >= :startAt', { startAt })
      .andWhere('delivery.createdAt <= :endAt', { endAt })
      .orderBy('delivery.createdAt', 'ASC')
      .addOrderBy('delivery.code', 'ASC')
      .addOrderBy('item.id', 'ASC');
    if (storeId !== undefined) {
      qb.andWhere('delivery.storeId = :storeId', { storeId });
    }
    if (warehouseId !== undefined) {
      qb.andWhere('delivery.warehouseId = :warehouseId', { warehouseId });
    }

    const rows = await qb.getRawMany();
    const pad = (n: number) => String(n).padStart(2, '0');
    return rows.map((row) => {
      const delivered = Number(row.deliveredBaseQuantity ?? 0);
      const received = Number(row.receivedBaseQuantity ?? 0);
      const created = new Date(row.deliveryDate);
      return {
        docCode: row.deliveryCode,
        requisitionCode: row.requisitionCode ?? null,
        date: `${created.getFullYear()}-${pad(created.getMonth() + 1)}-${pad(created.getDate())}`,
        fromWarehouse: `${row.warehouseCode} — ${row.warehouseName}`,
        toStore: `${row.storeCode} — ${row.storeName}`,
        status: row.deliveryStatus,
        productSku: row.productSku ?? '—',
        productName: row.productName ?? '—',
        baseUnit: row.baseUnit ?? '',
        requestedQuantity: Number(row.requestedBaseQuantity ?? 0),
        deliveredQuantity: delivered,
        receivedQuantity: received,
        completionRate: delivered > 0 ? (received / delivered) * 100 : 0,
      };
    });
  }

  private mergeStoreRevenue(
    activeStores: Location[],
    salesRows: Array<{
      storeId: number;
      storeCode: string;
      storeName: string;
      revenue: number;
      salesCount: number;
    }>,
  ) {
    const byId = new Map(
      salesRows.map((row) => [row.storeId, { ...row }]),
    );
    for (const store of activeStores) {
      if (!byId.has(store.id)) {
        byId.set(store.id, {
          storeId: store.id,
          storeCode: store.code,
          storeName: store.name,
          revenue: 0,
          salesCount: 0,
        });
      }
    }
    const merged = [...byId.values()].sort(
      (a, b) => b.revenue - a.revenue || a.storeCode.localeCompare(b.storeCode),
    );
    const totalRevenue = merged.reduce((sum, item) => sum + item.revenue, 0);
    return merged.map((item) => ({
      ...item,
      percentage:
        totalRevenue > 0
          ? Math.round((item.revenue / totalRevenue) * 10000) / 100
          : 0,
    }));
  }

  private resolveReportMonth(month?: string) {
    if (month) return month;
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  private applySaleFilters<T extends ObjectLiteral>(
    qb: SelectQueryBuilder<T>,
    storeId: number | undefined,
    from?: string,
    to?: string,
    warehouseId?: number,
  ) {
    if (storeId) {
      qb.andWhere('sale.storeId = :storeId', { storeId });
    }
    if (warehouseId !== undefined) {
      // Sales chỉ tính khi cửa hàng thuộc kho đang lọc (join qua store).
      qb.innerJoin('sale.store', 'saleStoreFilter');
      qb.andWhere('saleStoreFilter.warehouseId = :warehouseId', {
        warehouseId,
      });
    }
    if (from) {
      qb.andWhere('sale.saleDate >= :from', { from: from.slice(0, 10) });
    }
    if (to) {
      qb.andWhere('sale.saleDate <= :to', { to: to.slice(0, 10) });
    }
  }

  /**
   * Xác định phạm vi kho cho truy vấn dashboard (STEP 9, rule của STEP 2):
   *
   * - WAREHOUSE_MANAGER → luôn ép về kho được gán (`user.locationId`), bỏ qua
   *   yêu cầu từ client; validate kho còn tồn tại/đúng loại/active.
   * - ADMIN → dùng `requestedWarehouseId` (đã validate); không truyền = không lọc.
   * - Role cửa hàng → không lọc theo kho ở đây (đã khoá cứng theo store của mình).
   */
  private async resolveWarehouseScope(
    user: AuthUser,
    requestedWarehouseId?: number,
  ): Promise<Location | undefined> {
    if (user.role === Role.WAREHOUSE_MANAGER) {
      if (!user.locationId) {
        throw new BadRequestException('Quản lý kho chưa được gán kho');
      }
      const warehouse = await this.locationRepository.findOneBy({
        id: user.locationId,
      });
      if (
        !warehouse ||
        warehouse.type !== LocationType.WAREHOUSE ||
        !warehouse.isActive
      ) {
        throw new BadRequestException('Kho được giao không còn hoạt động');
      }
      return warehouse;
    }
    if (user.role === Role.ADMIN && requestedWarehouseId !== undefined) {
      const warehouse = await this.locationRepository.findOneBy({
        id: requestedWarehouseId,
      });
      if (!warehouse) {
        throw new NotFoundException('Không tìm thấy kho');
      }
      if (warehouse.type !== LocationType.WAREHOUSE) {
        throw new BadRequestException('Địa điểm chỉ định không phải là kho');
      }
      if (!warehouse.isActive) {
        throw new BadRequestException('Kho không còn hoạt động');
      }
      return warehouse;
    }
    return undefined;
  }

  /**
   * Xác định cửa hàng áp dụng cho truy vấn dashboard.
   * Quản lý cửa hàng không thể xem tổng hợp của cửa hàng khác bằng tham số storeId;
   * Admin hoặc quản lý kho có thể lọc cửa hàng theo request.
   * Nhân viên bán hàng không được xem số liệu tổng hợp nên bị chặn ngay tại đây,
   * kể cả khi gọi thẳng API thay vì qua giao diện.
   */
  private resolveStoreId(
    requestedStoreId: number | undefined,
    user: AuthUser,
  ): number | undefined {
    if (user.role === Role.STORE_STAFF) {
      throw new ForbiddenException(
        'Nhân viên cửa hàng không được xem số liệu tổng hợp',
      );
    }
    if (user.role === Role.STORE_MANAGER) {
      if (!user.locationId) {
        throw new ForbiddenException('Tài khoản chưa được gán cửa hàng');
      }
      return user.locationId;
    }
    return requestedStoreId;
  }

  private startOfDay(value: string) {
    return new Date(`${value.slice(0, 10)}T00:00:00`);
  }

  private endOfDay(value: string) {
    return new Date(`${value.slice(0, 10)}T23:59:59.999`);
  }
}
