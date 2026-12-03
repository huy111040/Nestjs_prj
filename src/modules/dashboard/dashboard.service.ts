/**
 * Tính số liệu dashboard bằng truy vấn tổng hợp SQL.
 *
 * Doanh thu và sản lượng chỉ tính phiếu RECORDED, đếm số phiếu đang chờ xử lý,
 * đếm mặt hàng dưới ngưỡng tồn thấp (20) và ép phạm vi cửa hàng theo vai trò.
 */

import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ObjectLiteral, Repository, SelectQueryBuilder } from 'typeorm';
import { DeliveryStatus } from '../../common/enums/delivery-status.enum';
import { RequisitionStatus } from '../../common/enums/requisition-status.enum';
import { ReturnStatus } from '../../common/enums/return-status.enum';
import { Role } from '../../common/enums/role.enum';
import { SaleStatus } from '../../common/enums/sale-status.enum';
import { AuthUser } from '../../decorators/current-user.decorator';
import { Delivery } from '../../entities/delivery.entity';
import { Inventory } from '../../entities/inventory.entity';
import { Requisition } from '../../entities/requisition.entity';
import { SaleItem } from '../../entities/sale-item.entity';
import { Sale } from '../../entities/sale.entity';
import { StockReturn } from '../../entities/stock-return.entity';
import {
  QueryDashboardDto,
  QueryRevenueTrendDto,
  QueryTopProductsDto,
} from './dto/query-dashboard.dto';

const LOW_STOCK_THRESHOLD = 20;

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
  ) {}

  /**
   * Tổng hợp số liệu dashboard cho toàn hệ thống hoặc cửa hàng hiện tại.
   * STORE_MANAGER chỉ nhận dữ liệu cửa hàng được gán, dù request có truyền storeId khác;
   * các số liệu sales và inventory được tính theo trạng thái RECORDED hoặc ngưỡng tồn thấp.
   */
  async summary(query: QueryDashboardDto, user: AuthUser) {
    const storeId = this.resolveStoreId(query.storeId, user);

    const saleQb = this.saleRepository
      .createQueryBuilder('sale')
      .select('COALESCE(SUM(sale.totalRevenue), 0)', 'revenue')
      .addSelect('COUNT(sale.id)', 'salesCount')
      .where('sale.status = :status', { status: SaleStatus.RECORDED });
    this.applySaleFilters(saleQb, storeId, query.from, query.to);

    const quantityQb = this.saleItemRepository
      .createQueryBuilder('item')
      .innerJoin('item.sale', 'sale')
      .select('COALESCE(SUM(item.baseQuantity), 0)', 'soldQuantity')
      .where('sale.status = :status', { status: SaleStatus.RECORDED });
    this.applySaleFilters(quantityQb, storeId, query.from, query.to);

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
    const groupBy = query.groupBy ?? 'month';
    const format = groupBy === 'day' ? '%Y-%m-%d' : '%Y-%m';

    const qb = this.saleRepository
      .createQueryBuilder('sale')
      .select(`DATE_FORMAT(sale.saleDate, '${format}')`, 'period')
      .addSelect('COALESCE(SUM(sale.totalRevenue), 0)', 'revenue')
      .addSelect('COUNT(sale.id)', 'salesCount')
      .where('sale.status = :status', { status: SaleStatus.RECORDED });
    this.applySaleFilters(qb, storeId, query.from, query.to);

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
    this.applySaleFilters(qb, storeId, query.from, query.to);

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

  private applySaleFilters<T extends ObjectLiteral>(
    qb: SelectQueryBuilder<T>,
    storeId: number | undefined,
    from?: string,
    to?: string,
  ) {
    if (storeId) {
      qb.andWhere('sale.storeId = :storeId', { storeId });
    }
    if (from) {
      qb.andWhere('sale.saleDate >= :from', { from: from.slice(0, 10) });
    }
    if (to) {
      qb.andWhere('sale.saleDate <= :to', { to: to.slice(0, 10) });
    }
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
    return new Date(`${value.slice(0, 10)}T23:59:59`);
  }
}
