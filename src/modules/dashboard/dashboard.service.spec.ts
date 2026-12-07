import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DeliveryStatus } from '../../common/enums/delivery-status.enum';
import { LocationType } from '../../common/enums/location-type.enum';
import { Role } from '../../common/enums/role.enum';
import { AuthUser } from '../../decorators/current-user.decorator';
import { buildMonthlyReportDocx, MonthlyReportData } from './dashboard-word-report.builder';
import { DashboardService } from './dashboard.service';

describe('DashboardService Word report export', () => {
  function makeQb(result: { rawOne?: any; rawMany?: any[]; count?: number } = {}) {
    const qb: any = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      innerJoin: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      addGroupBy: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue(result.rawOne ?? {}),
      getRawMany: jest.fn().mockResolvedValue(result.rawMany ?? []),
      getCount: jest.fn().mockResolvedValue(result.count ?? 0),
    };
    return qb;
  }

  function makeService(locationResult: any = null, deliveryRows: any[] = []) {
    const repo = () => ({
      createQueryBuilder: jest.fn(() => makeQb()),
    });
    const deliveryRepo = () => ({
      createQueryBuilder: jest.fn(() => makeQb({ rawMany: deliveryRows })),
    });
    const locationRepo = {
      findOneBy: jest.fn().mockResolvedValue(locationResult),
      find: jest.fn().mockResolvedValue([]),
    };
    return new DashboardService(
      repo() as any,
      repo() as any,
      deliveryRepo() as any,
      repo() as any,
      repo() as any,
      repo() as any,
      locationRepo as any,
      repo() as any,
      repo() as any,
    );
  }

  it('generates valid .docx buffers for both system-wide and single-store reports', async () => {
    const baseData: MonthlyReportData = {
      month: '2026-12',
      monthLabel: '12/2026',
      from: '2026-12-01',
      to: '2026-12-31',
      scopeLabel: 'Toàn hệ thống (Tất cả cửa hàng & Kho trung tâm)',
      isSystemWide: true,
      generatedBy: 'Nguyễn Văn Admin',
      generatedRoleLabel: 'Quản trị viên',
      generatedAt: new Date('2026-12-03T16:30:00'),
      lowStockThreshold: 20,
      summary: {
        revenue: 1550000,
        salesCount: 12,
        soldQuantity: 45,
        averageOrderValue: 129166.67,
        cancelledSalesCount: 1,
        cancelledSalesRevenue: 50000,
        pendingRequisitions: 2,
        pendingDeliveries: 1,
        awaitingConfirmation: 1,
        pendingReturns: 0,
        lowStockCount: 2,
      },
      documents: {
        requisitions: { total: 4, fulfilled: 2, partiallyFulfilled: 1, rejected: 0, pending: 1 },
        deliveries: { total: 3, received: 1, partiallyReceived: 1, approved: 1, pending: 0 },
        returns: { total: 1, received: 1, pending: 0, rejected: 0 },
        stockImports: { total: 2, totalBaseQuantity: 120 },
      },
      revenueByStore: [
        { storeId: 2, storeCode: 'CH01', storeName: 'Cửa hàng 1', salesCount: 12, revenue: 1550000, percentage: 100 },
      ],
      categoryStructure: [
        { categoryId: 1, categoryName: 'Đồ uống', quantity: 30, value: 900000, percentage: 100 },
      ],
      topProducts: [
        { productId: 1, sku: 'SP001', name: 'Nước suối', baseUnit: 'Chai', quantity: 30, revenue: 300000 },
      ],
      transferDetails: [
        {
          docCode: 'PX-12-1',
          requisitionCode: 'DN-12-1',
          date: '2026-12-02',
          fromWarehouse: 'KHO01 — Kho trung tâm',
          toStore: 'CH01 — Cửa hàng 1',
          status: DeliveryStatus.PARTIALLY_RECEIVED,
          productSku: 'SP001',
          productName: 'Nước suối',
          baseUnit: 'Chai',
          requestedQuantity: 12,
          deliveredQuantity: 10,
          receivedQuantity: 8,
          completionRate: 80,
        },
      ],
      lowStockItems: [
        { locationCode: 'KHO01', locationName: 'Kho trung tâm', locationType: 'WAREHOUSE', sku: 'SP002', productName: 'Mì gói', baseUnit: 'Gói', quantity: 8 },
        { locationCode: 'CH01', locationName: 'Cửa hàng 1', locationType: 'STORE', sku: 'SP003', productName: 'Sữa hộp', baseUnit: 'Hộp', quantity: 5 },
      ],
    };

    const systemBuf = await buildMonthlyReportDocx(baseData);
    expect(Buffer.isBuffer(systemBuf)).toBe(true);
    expect(systemBuf.subarray(0, 2).toString('ascii')).toBe('PK');
    expect(systemBuf.length).toBeGreaterThan(2000);

    const storeBuf = await buildMonthlyReportDocx({
      ...baseData,
      scopeLabel: 'CH01 — Cửa hàng 1',
      storeAddress: '123 Lê Lợi',
      isSystemWide: false,
      revenueByStore: [],
      documents: { ...baseData.documents, stockImports: undefined },
      lowStockItems: [baseData.lowStockItems[1]],
    });
    expect(storeBuf.subarray(0, 2).toString('ascii')).toBe('PK');
    expect(storeBuf.length).toBeGreaterThan(2000);
  });

  it('rejects STORE_STAFF and unassigned STORE_MANAGER', async () => {
    const service = makeService();
    const staff: AuthUser = {
      id: 10,
      username: 'nv01',
      fullName: 'Nhân viên',
      role: Role.STORE_STAFF,
      locationId: 2,
    };
    const unassignedMgr: AuthUser = {
      id: 11,
      username: 'cht01',
      fullName: 'Cửa hàng trưởng',
      role: Role.STORE_MANAGER,
    };

    await expect(service.exportWordReport({ month: '2026-12' }, staff)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      service.exportWordReport({ month: '2026-12' }, unassignedMgr),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects missing store or warehouse locationId when filtering by store', async () => {
    const missingService = makeService(null);
    const admin: AuthUser = {
      id: 1,
      username: 'admin',
      fullName: 'Admin',
      role: Role.ADMIN,
    };
    await expect(
      missingService.exportWordReport({ month: '2026-12', storeId: 999 }, admin),
    ).rejects.toThrow(NotFoundException);

    const warehouseService = makeService({
      id: 1,
      code: 'KHO',
      name: 'Kho trung tâm',
      type: LocationType.WAREHOUSE,
    });
    await expect(
      warehouseService.exportWordReport({ month: '2026-12', storeId: 1 }, admin),
    ).rejects.toThrow(BadRequestException);
  });

  it('maps per-document warehouse-to-store transfer rows with completion rate', async () => {
    const service = makeService(
      { id: 2, code: 'CH01', name: 'Cửa hàng 1', type: LocationType.STORE },
      [
        {
          deliveryCode: 'PX-12-1',
          deliveryDate: new Date('2026-12-02T11:00:00'),
          deliveryStatus: DeliveryStatus.PARTIALLY_RECEIVED,
          requisitionCode: 'DN-12-1',
          warehouseCode: 'KHO01',
          warehouseName: 'Kho trung tâm',
          storeCode: 'CH01',
          storeName: 'Cửa hàng 1',
          productSku: 'SP001',
          productName: 'Nước ngọt',
          baseUnit: 'Chai',
          requestedBaseQuantity: '12.000',
          deliveredBaseQuantity: '10.000',
          receivedBaseQuantity: '8.000',
        },
        {
          deliveryCode: 'PX-12-2',
          deliveryDate: new Date('2026-12-05T09:30:00'),
          deliveryStatus: DeliveryStatus.APPROVED,
          requisitionCode: null,
          warehouseCode: 'KHO01',
          warehouseName: 'Kho trung tâm',
          storeCode: 'CH01',
          storeName: 'Cửa hàng 1',
          productSku: 'SP002',
          productName: 'Mì gói',
          baseUnit: 'Gói',
          requestedBaseQuantity: null,
          deliveredBaseQuantity: '6.000',
          receivedBaseQuantity: null,
        },
      ],
    );
    const admin: AuthUser = {
      id: 1,
      username: 'admin',
      fullName: 'Admin',
      role: Role.ADMIN,
    };

    const data = await service.getMonthlyReportData(
      { month: '2026-12', storeId: 2 },
      admin,
    );

    expect(data.transferDetails).toEqual([
      {
        docCode: 'PX-12-1',
        requisitionCode: 'DN-12-1',
        date: '2026-12-02',
        fromWarehouse: 'KHO01 — Kho trung tâm',
        toStore: 'CH01 — Cửa hàng 1',
        status: DeliveryStatus.PARTIALLY_RECEIVED,
        productSku: 'SP001',
        productName: 'Nước ngọt',
        baseUnit: 'Chai',
        requestedQuantity: 12,
        deliveredQuantity: 10,
        receivedQuantity: 8,
        completionRate: 80,
      },
      {
        docCode: 'PX-12-2',
        requisitionCode: null,
        date: '2026-12-05',
        fromWarehouse: 'KHO01 — Kho trung tâm',
        toStore: 'CH01 — Cửa hàng 1',
        status: DeliveryStatus.APPROVED,
        productSku: 'SP002',
        productName: 'Mì gói',
        baseUnit: 'Gói',
        requestedQuantity: 0,
        deliveredQuantity: 6,
        receivedQuantity: 0,
        completionRate: 0,
      },
    ]);
  });
});
