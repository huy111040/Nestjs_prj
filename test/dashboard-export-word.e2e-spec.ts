import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { config } from 'dotenv';
import { randomBytes } from 'node:crypto';
import { Connection, createConnection } from 'mysql2/promise';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { DeliveryStatus } from '../src/common/enums/delivery-status.enum';
import { LocationType } from '../src/common/enums/location-type.enum';
import { Role } from '../src/common/enums/role.enum';
import { SaleStatus } from '../src/common/enums/sale-status.enum';
import { entities } from '../src/entities';
import { Category } from '../src/entities/category.entity';
import { Delivery } from '../src/entities/delivery.entity';
import { Inventory } from '../src/entities/inventory.entity';
import { Location } from '../src/entities/location.entity';
import { Product } from '../src/entities/product.entity';
import { ProductUnit } from '../src/entities/product-unit.entity';
import { Requisition } from '../src/entities/requisition.entity';
import { Sale } from '../src/entities/sale.entity';
import { StockImport } from '../src/entities/stock-import.entity';
import { Unit } from '../src/entities/unit.entity';
import { RolesGuard } from '../src/guards/roles.guard';
import { TransformInterceptor } from '../src/interceptors/transform.interceptor';
import { DashboardModule } from '../src/modules/dashboard/dashboard.module';
import { DashboardService } from '../src/modules/dashboard/dashboard.service';

config();
jest.setTimeout(30000);

describe('Dashboard Word report export (HTTP + MySQL)', () => {
  const database = `erp_word_test_${randomBytes(8).toString('hex')}`;
  const dbOptions = {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USERNAME ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
  };
  let connection: Connection;
  let app: INestApplication;
  let db: DataSource;
  let dashboardService: DashboardService;
  let warehouse: Location;
  let ch01: Location;
  let ch02: Location;

  const binaryParser = (res: any, callback: (err: Error | null, body?: Buffer) => void) => {
    const chunks: Buffer[] = [];
    res.on('data', (chunk: Buffer) => chunks.push(chunk));
    res.on('end', () => callback(null, Buffer.concat(chunks)));
  };

  beforeAll(async () => {
    connection = await createConnection(dbOptions);
    await connection.query('CREATE DATABASE ?? CHARACTER SET utf8mb4', [database]);
    const module = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'mysql',
          ...dbOptions,
          username: dbOptions.user,
          database,
          entities,
          synchronize: true,
          retryAttempts: 1,
        }),
        DashboardModule,
      ],
      providers: [RolesGuard],
    }).compile();

    app = module.createNestApplication();
    db = module.get(DataSource);
    dashboardService = module.get(DashboardService);
    app.setGlobalPrefix('api');
    app.use((req, _res, next) => {
      const role = req.headers['x-test-role'] as Role;
      req.user =
        role === Role.STORE_MANAGER || role === Role.STORE_STAFF
          ? {
              id: 3,
              username: 'ch01',
              fullName: 'Cửa hàng trưởng CH01',
              role,
              locationId: ch01.id,
            }
            // Multi-warehouse: QL kho mô phỏng phải gắn kho đang test (closure
            // chạy lúc request, khi warehouse đã được gán trong beforeAll).
          : role === Role.WAREHOUSE_MANAGER
            ? {
                id: 2,
                username: 'khohang',
                fullName: 'Quản lý kho',
                role,
                locationId: warehouse.id,
              }
            : {
                id: 1,
                username: 'admin',
                fullName: 'Quản trị / Kho',
                role,
              };
      next();
    });
    app.useGlobalGuards(module.get(RolesGuard));
    app.useGlobalInterceptors(new TransformInterceptor(module.get(Reflector)));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();

    warehouse = await db.manager.save(Location, {
      code: 'KHO01',
      name: 'Kho trung tâm',
      type: LocationType.WAREHOUSE,
    });
    ch01 = await db.manager.save(Location, {
      code: 'CH01',
      name: 'Cửa hàng 1',
      type: LocationType.STORE,
      address: '10 Nguyễn Huệ',
      // Multi-warehouse: cửa hàng phải gắn kho phục vụ để bộ lọc theo kho
      // (do QL kho mang locationId) vẫn thấy được doanh số của 2 cửa hàng này.
      warehouseId: warehouse.id,
    });
    ch02 = await db.manager.save(Location, {
      code: 'CH02',
      name: 'Cửa hàng 2',
      type: LocationType.STORE,
      address: '20 Lê Lợi',
      warehouseId: warehouse.id,
    });

    const category = await db.manager.save(Category, { name: 'Đồ uống' });
    const unit = await db.manager.save(Unit, { name: 'Chai' });
    const product = await db.manager.save(Product, {
      sku: 'SP001',
      name: 'Nước ngọt',
      categoryId: category.id,
      baseUnitId: unit.id,
    });
    await db.manager.save(ProductUnit, {
      productId: product.id,
      unitId: unit.id,
      factor: 1,
      price: 15000,
    });

    // Low stock across central warehouse + both stores
    await db.manager.save(Inventory, [
      { locationId: warehouse.id, productId: product.id, quantity: 6 },
      { locationId: ch01.id, productId: product.id, quantity: 4 },
      { locationId: ch02.id, productId: product.id, quantity: 9 },
    ]);

    // Monthly sales in 2026-12 (CH01 & CH02) + 2026-11 (excluded from 2026-12)
    await db.manager.save(Sale, [
      {
        code: 'BH-12-1',
        storeId: ch01.id,
        saleDate: '2026-12-03',
        status: SaleStatus.RECORDED,
        totalRevenue: 150000,
        createdBy: 3,
        items: [{ productId: product.id, unitId: unit.id, quantity: 10, baseQuantity: 10, unitPrice: 15000, revenue: 150000 }],
      },
      {
        code: 'BH-12-2',
        storeId: ch02.id,
        saleDate: '2026-12-03',
        status: SaleStatus.RECORDED,
        totalRevenue: 300000,
        createdBy: 1,
        items: [{ productId: product.id, unitId: unit.id, quantity: 20, baseQuantity: 20, unitPrice: 15000, revenue: 300000 }],
      },
      {
        code: 'BH-11-1',
        storeId: ch01.id,
        saleDate: '2026-11-20',
        status: SaleStatus.RECORDED,
        totalRevenue: 999000,
        createdBy: 3,
        items: [{ productId: product.id, unitId: unit.id, quantity: 66, baseQuantity: 66, unitPrice: 15000, revenue: 999000 }],
      },
    ]);

    const req1 = await db.manager.save(Requisition, {
      code: 'DN-12-1',
      storeId: ch01.id,
      // Multi-warehouse: warehouseId là cột NOT NULL của đề nghị.
      warehouseId: warehouse.id,
      createdBy: 3,
      createdAt: new Date('2026-12-02T10:00:00'),
      items: [
        {
          productId: product.id,
          unitId: unit.id,
          quantity: 12,
          baseQuantity: 12,
          approvedQuantity: 10,
          approvedBaseQuantity: 10,
        },
      ],
    });
    await db.manager.save(Delivery, {
      code: 'PX-12-1',
      requisitionId: req1.id,
      warehouseId: warehouse.id,
      storeId: ch01.id,
      status: DeliveryStatus.PARTIALLY_RECEIVED,
      createdBy: 1,
      createdAt: new Date('2026-12-02T11:00:00'),
      items: [{ productId: product.id, unitId: unit.id, quantity: 10, baseQuantity: 10, receivedQuantity: 8, receivedBaseQuantity: 8 }],
    });

    const req2 = await db.manager.save(Requisition, {
      code: 'DN-12-2',
      storeId: ch02.id,
      warehouseId: warehouse.id,
      createdBy: 1,
      createdAt: new Date('2026-12-04T10:00:00'),
      items: [
        { productId: product.id, unitId: unit.id, quantity: 5, baseQuantity: 5 },
      ],
    });
    await db.manager.save(Delivery, {
      code: 'PX-12-2',
      requisitionId: req2.id,
      warehouseId: warehouse.id,
      storeId: ch02.id,
      status: DeliveryStatus.RECEIVED,
      createdBy: 1,
      createdAt: new Date('2026-12-04T11:00:00'),
      items: [{ productId: product.id, unitId: unit.id, quantity: 5, baseQuantity: 5, receivedQuantity: 5, receivedBaseQuantity: 5 }],
    });

    // Ngoài kỳ báo cáo 2026-12: phải bị loại khỏi phần chi tiết luân chuyển
    await db.manager.save(Delivery, {
      code: 'PX-11-1',
      requisitionId: req1.id,
      warehouseId: warehouse.id,
      storeId: ch01.id,
      status: DeliveryStatus.RECEIVED,
      createdBy: 1,
      createdAt: new Date('2026-11-20T11:00:00'),
      items: [{ productId: product.id, unitId: unit.id, quantity: 7, baseQuantity: 7, receivedQuantity: 7, receivedBaseQuantity: 7 }],
    });
    await db.manager.save(StockImport, {
      code: 'PN-12-1',
      locationId: warehouse.id,
      createdBy: 1,
      createdAt: new Date('2026-12-01T09:00:00'),
      items: [{ productId: product.id, unitId: unit.id, quantity: 50, baseQuantity: 50 }],
    });
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      if (connection) {
        try {
          await connection.query('DROP DATABASE IF EXISTS ??', [database]);
        } finally {
          await connection.end();
        }
      }
    }
  });

  it('allows ADMIN to export system-wide monthly report including central warehouse low stock', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/dashboard/export-word?month=2026-12')
      .set('x-test-role', Role.ADMIN)
      .buffer(true)
      .parse(binaryParser)
      .expect(200);

    expect(res.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    expect(res.headers['content-disposition']).toContain(
      'bao-cao-thong-ke-2026-12-toan-he-thong.docx',
    );
    expect(Buffer.isBuffer(res.body)).toBe(true);
    expect(res.body.subarray(0, 2).toString('ascii')).toBe('PK');

    const data = await dashboardService.getMonthlyReportData(
      { month: '2026-12' },
      { id: 1, username: 'admin', fullName: 'Admin', role: Role.ADMIN },
    );
    expect(data.isSystemWide).toBe(true);
    expect(data.summary.revenue).toBe(450000);
    expect(data.revenueByStore).toHaveLength(2);
    expect(data.documents.deliveries.partiallyReceived).toBe(1);
    expect(data.documents.stockImports?.total).toBe(1);
    expect(data.lowStockItems.map((i) => i.locationCode)).toEqual([
      'KHO01',
      'CH01',
      'CH02',
    ]);
    expect(data.transferDetails.map((row) => row.docCode)).toEqual([
      'PX-12-1',
      'PX-12-2',
    ]);
    expect(data.transferDetails[0]).toMatchObject({
      requisitionCode: 'DN-12-1',
      date: '2026-12-02',
      fromWarehouse: 'KHO01 — Kho trung tâm',
      toStore: 'CH01 — Cửa hàng 1',
      status: DeliveryStatus.PARTIALLY_RECEIVED,
      productSku: 'SP001',
      requestedQuantity: 12,
      deliveredQuantity: 10,
      receivedQuantity: 8,
      completionRate: 80,
    });
  });

  it('allows WAREHOUSE_MANAGER to filter Word export by a single store', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/dashboard/export-word?month=2026-12&storeId=${ch02.id}`)
      .set('x-test-role', Role.WAREHOUSE_MANAGER)
      .buffer(true)
      .parse(binaryParser)
      .expect(200);

    expect(res.headers['content-disposition']).toContain(
      'bao-cao-thong-ke-2026-12-ch02.docx',
    );
    expect(res.body.subarray(0, 2).toString('ascii')).toBe('PK');

    const data = await dashboardService.getMonthlyReportData(
      { month: '2026-12', storeId: ch02.id },
      { id: 2, username: 'khohang', fullName: 'Quản lý kho', role: Role.WAREHOUSE_MANAGER, locationId: warehouse.id },
    );
    expect(data.isSystemWide).toBe(false);
    expect(data.summary.revenue).toBe(300000);
    expect(data.lowStockItems.map((i) => i.locationCode)).toEqual(['CH02']);
    expect(data.transferDetails.map((row) => row.docCode)).toEqual(['PX-12-2']);
    expect(data.transferDetails[0].completionRate).toBe(100);
  });

  it('locks STORE_MANAGER export to their assigned store even when another storeId is requested', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/dashboard/export-word?month=2026-12&storeId=${ch02.id}`)
      .set('x-test-role', Role.STORE_MANAGER)
      .buffer(true)
      .parse(binaryParser)
      .expect(200);

    expect(res.headers['content-disposition']).toContain(
      'bao-cao-thong-ke-2026-12-ch01.docx',
    );
    expect(res.body.subarray(0, 2).toString('ascii')).toBe('PK');

    const data = await dashboardService.getMonthlyReportData(
      { month: '2026-12', storeId: ch02.id },
      { id: 3, username: 'ch01', fullName: 'Cửa hàng trưởng CH01', role: Role.STORE_MANAGER, locationId: ch01.id },
    );
    expect(data.isSystemWide).toBe(false);
    expect(data.scopeLabel).toContain('CH01');
    expect(data.summary.revenue).toBe(150000);
    expect(data.lowStockItems.map((i) => i.locationCode)).toEqual(['CH01']);
    expect(data.transferDetails.map((row) => row.docCode)).toEqual(['PX-12-1']);
  });

  it('forbids STORE_STAFF and validates month format', async () => {
    await request(app.getHttpServer())
      .get('/api/dashboard/export-word?month=2026-12')
      .set('x-test-role', Role.STORE_STAFF)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/dashboard/export-word?month=2026-13')
      .set('x-test-role', Role.ADMIN)
      .expect(400);
  });
});
