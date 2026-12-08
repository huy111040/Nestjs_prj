/**
 * Multi-warehouse e2e (phương án B): cửa hàng được phục vụ bởi đúng kho,
 * chặn truy cập chéo kho, phiếu trả truy vết về phiếu xuất gốc và báo cáo
 * dashboard/Word chỉ lấy số liệu của kho được yêu cầu.
 */

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { config } from 'dotenv';
import { randomBytes } from 'node:crypto';
import { Connection, createConnection } from 'mysql2/promise';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { LocationType } from '../src/common/enums/location-type.enum';
import { ReturnReason } from '../src/common/enums/return-reason.enum';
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
import { StoreWarehouseRule } from '../src/entities/store-warehouse-rule.entity';
import { Unit } from '../src/entities/unit.entity';
import { RolesGuard } from '../src/guards/roles.guard';
import { DashboardModule } from '../src/modules/dashboard/dashboard.module';
import { DashboardService } from '../src/modules/dashboard/dashboard.service';
import { DeliveriesModule } from '../src/modules/deliveries/deliveries.module';
import { RequisitionsModule } from '../src/modules/requisitions/requisitions.module';
import { ReturnsModule } from '../src/modules/returns/returns.module';
import { StockImportsModule } from '../src/modules/stock-imports/stock-imports.module';
import { UsersModule } from '../src/modules/users/users.module';
import { WarehouseRulesModule } from '../src/modules/warehouse-rules/warehouse-rules.module';

config();
jest.setTimeout(30000);

type TestUser = 'admin' | 'ch01' | 'ch03' | 'ch04' | 'ch05' | 'khohang' | 'kho2';

describe('Multi-warehouse (HTTP + MySQL)', () => {
  const database = `erp_mw_test_${randomBytes(8).toString('hex')}`;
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
  let w1: Location;
  let w2: Location;
  let w3: Location;
  let ch01: Location;
  let ch03: Location;
  let ch04: Location;
  let ch05: Location;
  let unit: Unit;
  let product: Product;
  let requisition: any;
  let delivery: any;

  const binaryParser = (
    res: any,
    callback: (err: Error | null, body?: Buffer) => void,
  ) => {
    const chunks: Buffer[] = [];
    res.on('data', (chunk: Buffer) => chunks.push(chunk));
    res.on('end', () => callback(null, Buffer.concat(chunks)));
  };

  /** Gắn danh tính giả lập theo header x-test-user (đọc trong middleware). */
  function auth(user: TestUser) {
    // supertest chỉ có .set() sau khi có request/agent, không phải request(server).
    return request
      .agent(app.getHttpServer())
      .set('x-test-user', user)
      .set(
        'x-test-role',
        user === 'ch01' || user === 'ch03' || user === 'ch04' || user === 'ch05'
          ? Role.STORE_MANAGER
          : user === 'khohang' || user === 'kho2'
            ? Role.WAREHOUSE_MANAGER
            : Role.ADMIN,
      );
  }

  async function stockAt(locationId: number) {
    const row = await db.manager.findOne(Inventory, {
      where: { locationId, productId: product.id },
    });
    return Number(row?.quantity ?? 0);
  }

  beforeAll(async () => {
    connection = await createConnection(dbOptions);
    await connection.query('CREATE DATABASE ?? CHARACTER SET utf8mb4', [
      database,
    ]);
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
        RequisitionsModule,
        DeliveriesModule,
        ReturnsModule,
        StockImportsModule,
        WarehouseRulesModule,
        UsersModule,
        DashboardModule,
      ],
      providers: [RolesGuard],
    }).compile();

    app = module.createNestApplication();
    db = module.get(DataSource);
    dashboardService = module.get(DashboardService);
    app.setGlobalPrefix('api');
    app.use((req, _res, next) => {
      const who = req.headers['x-test-user'] as TestUser | undefined;
      // Closure chạy lúc request (sau khi fixtures trong beforeAll được gán).
      switch (who) {
        case 'ch01':
          req.user = {
            id: 4,
            username: 'ch01',
            fullName: 'CH01',
            role: Role.STORE_MANAGER,
            locationId: ch01.id,
          };
          break;
        case 'ch03':
          req.user = {
            id: 5,
            username: 'ch03',
            fullName: 'CH03',
            role: Role.STORE_MANAGER,
            locationId: ch03.id,
          };
          break;
        case 'ch04':
          req.user = {
            id: 6,
            username: 'ch04',
            fullName: 'CH04',
            role: Role.STORE_MANAGER,
            locationId: ch04.id,
          };
          break;
        case 'ch05':
          req.user = {
            id: 7,
            username: 'ch05',
            fullName: 'CH05',
            role: Role.STORE_MANAGER,
            locationId: ch05.id,
          };
          break;
        case 'khohang':
          req.user = {
            id: 2,
            username: 'khohang',
            fullName: 'QL Kho 1',
            role: Role.WAREHOUSE_MANAGER,
            locationId: w1.id,
          };
          break;
        case 'kho2':
          req.user = {
            id: 3,
            username: 'kho2',
            fullName: 'QL Kho 2',
            role: Role.WAREHOUSE_MANAGER,
            locationId: w2.id,
          };
          break;
        default:
          req.user = {
            id: 1,
            username: 'admin',
            fullName: 'Admin',
            role: Role.ADMIN,
          };
      }
      next();
    });
    app.useGlobalGuards(module.get(RolesGuard));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();

    w1 = await db.manager.save(Location, {
      code: 'KHO1',
      name: 'Kho 1',
      type: LocationType.WAREHOUSE,
    });
    w2 = await db.manager.save(Location, {
      code: 'KHO2',
      name: 'Kho 2',
      type: LocationType.WAREHOUSE,
    });
    w3 = await db.manager.save(Location, {
      code: 'KHO3',
      name: 'Kho 3 ngừng hoạt động',
      type: LocationType.WAREHOUSE,
      isActive: false,
    });
    ch01 = await db.manager.save(Location, {
      code: 'CH01',
      name: 'Cửa hàng 1',
      type: LocationType.STORE,
      warehouseId: w1.id,
    });
    ch03 = await db.manager.save(Location, {
      code: 'CH03',
      name: 'Cửa hàng 3',
      type: LocationType.STORE,
      warehouseId: w2.id,
    });
    ch04 = await db.manager.save(Location, {
      code: 'CH04',
      name: 'Cửa hàng 4',
      type: LocationType.STORE,
      warehouseId: w3.id,
    });
    // CH05 mặc định W1 nhưng sẽ được đổi sang W2 bằng rule phục vụ.
    ch05 = await db.manager.save(Location, {
      code: 'CH05',
      name: 'Cửa hàng 5',
      type: LocationType.STORE,
      warehouseId: w1.id,
    });

    const category = await db.manager.save(Category, { name: 'Đồ uống' });
    unit = await db.manager.save(Unit, { name: 'Chai' });
    product = await db.manager.save(Product, {
      sku: 'MW-SP1',
      name: 'Nước ngọt',
      categoryId: category.id,
      baseUnitId: unit.id,
    });
    await db.manager.save(ProductUnit, {
      productId: product.id,
      unitId: unit.id,
      factor: 1,
      price: 10000,
    });
    await db.manager.save(Inventory, [
      { locationId: w1.id, productId: product.id, quantity: 0 },
      { locationId: w2.id, productId: product.id, quantity: 1000 },
      { locationId: ch03.id, productId: product.id, quantity: 50 },
    ]);

    // Doanh số tháng 2026-12: chỉ có CH01 (W1) và CH03 (W2) để kiểm tra scope.
    await db.manager.save(Sale, [
      {
        code: 'BH-MW-1',
        storeId: ch01.id,
        saleDate: '2026-12-05',
        status: SaleStatus.RECORDED,
        totalRevenue: 100000,
        createdBy: 4,
        items: [
          {
            productId: product.id,
            unitId: unit.id,
            quantity: 10,
            baseQuantity: 10,
            unitPrice: 10000,
            revenue: 100000,
          },
        ],
      },
      {
        code: 'BH-MW-2',
        storeId: ch03.id,
        saleDate: '2026-12-06',
        status: SaleStatus.RECORDED,
        totalRevenue: 250000,
        createdBy: 5,
        items: [
          {
            productId: product.id,
            unitId: unit.id,
            quantity: 25,
            baseQuantity: 25,
            unitPrice: 10000,
            revenue: 250000,
          },
        ],
      },
    ]);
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

  it('1) CH03 (thuộc W2) tạo đề nghị → warehouseId = W2', async () => {
    const { body } = await auth('ch03')
      .post('/api/requisitions')
      .send({ items: [{ productId: product.id, unitId: unit.id, quantity: 10 }] })
      .expect(201);

    expect(body.warehouseId).toBe(w2.id);
    requisition = body;
    await auth('admin')
      .patch(`/api/requisitions/${body.id}/approve`)
      .send({ items: [{ itemId: body.items[0].id, approvedQuantity: 10 }] })
      .expect(200);
  });

  it('2) kho2 tạo + duyệt phiếu xuất → trừ tồn W2, W1 giữ nguyên, không lỗi tồn kho', async () => {
    const { body } = await auth('kho2')
      .post('/api/deliveries')
      .send({ requisitionId: requisition.id })
      .expect(201);
    expect(body.warehouseId).toBe(w2.id);
    delivery = body;

    await auth('kho2').patch(`/api/deliveries/${body.id}/approve`).expect(200);
    expect(await stockAt(w2.id)).toBe(990);
    expect(await stockAt(w1.id)).toBe(0);

    // Cửa hàng xác nhận nhận đủ để phiếu đủ điều kiện làm gốc phiếu trả.
    await auth('ch03')
      .patch(`/api/deliveries/${body.id}/confirm`)
      .send({
        items: [{ itemId: body.items[0].id, receivedQuantity: 10 }],
      })
      .expect(200);
  });

  it('3) khohang (W1) không xem/duyệt được phiếu của W2 → 403', async () => {
    await auth('khohang').get(`/api/deliveries/${delivery.id}`).expect(403);

    // Tạo thêm một phiếu W2 còn PENDING để kiểm tra duyệt chéo kho.
    const { body: req2 } = await auth('ch03')
      .post('/api/requisitions')
      .send({ items: [{ productId: product.id, unitId: unit.id, quantity: 2 }] })
      .expect(201);
    await auth('admin')
      .patch(`/api/requisitions/${req2.id}/approve`)
      .send({ items: [{ itemId: req2.items[0].id, approvedQuantity: 2 }] })
      .expect(200);
    const { body: pending } = await auth('kho2')
      .post('/api/deliveries')
      .send({ requisitionId: req2.id })
      .expect(201);
    await auth('khohang').patch(`/api/deliveries/${pending.id}/approve`).expect(403);

    // Regression: tạo phiếu từ đề nghị W2 bằng tài khoản QL kho W1 phải bị
    // chặn TRONG transaction — API trả 403 và không được lưu row nào.
    const { body: reqForLeak } = await auth('ch03')
      .post('/api/requisitions')
      .send({ items: [{ productId: product.id, unitId: unit.id, quantity: 2 }] })
      .expect(201);
    await auth('admin')
      .patch(`/api/requisitions/${reqForLeak.id}/approve`)
      .send({ items: [{ itemId: reqForLeak.items[0].id, approvedQuantity: 2 }] })
      .expect(200);
    await auth('khohang')
      .post('/api/deliveries')
      .send({ requisitionId: reqForLeak.id })
      .expect(403);
    expect(
      await db.manager.count(Delivery, {
        where: { requisitionId: reqForLeak.id },
      }),
    ).toBe(0);
  });

  it('4) CH03 trả hàng theo phiếu W2 + kho2 duyệt/nhận → warehouseId W2, tồn W2 tăng', async () => {
    const { body } = await auth('ch03')
      .post('/api/returns')
      .send({
        deliveryId: delivery.id,
        reason: ReturnReason.DAMAGED,
        items: [
          { productId: product.id, unitId: unit.id, quantity: 5 },
        ],
      })
      .expect(201);
    expect(body.deliveryId).toBe(delivery.id);
    expect(body.warehouseId).toBe(w2.id);

    await auth('kho2').patch(`/api/returns/${body.id}/approve`).expect(200);
    await auth('kho2')
      .patch(`/api/returns/${body.id}/confirm`)
      .send({
        items: [{ itemId: body.items[0].id, receivedQuantity: 5 }],
      })
      .expect(200);

    expect(await stockAt(w2.id)).toBe(995);
    expect(await stockAt(w1.id)).toBe(0);
  });

  it('5) khohang nhập kho vào W2 → 403', async () => {
    await auth('khohang')
      .post('/api/stock-imports')
      .send({
        locationId: w2.id,
        items: [{ productId: product.id, unitId: unit.id, quantity: 5 }],
      })
      .expect(403);
  });

  it('6) kho inactive / deliveryId sai cửa hàng bị từ chối', async () => {
    // 6a. Đề nghị của CH04 trỏ vào W3 (inactive): ADMIN tạo phiếu xuất → 400.
    const { body: req3 } = await auth('ch04')
      .post('/api/requisitions')
      .send({ items: [{ productId: product.id, unitId: unit.id, quantity: 3 }] })
      .expect(201);
    await auth('admin')
      .patch(`/api/requisitions/${req3.id}/approve`)
      .send({ items: [{ itemId: req3.items[0].id, approvedQuantity: 3 }] })
      .expect(200);
    const { body: error } = await auth('admin')
      .post('/api/deliveries')
      .send({ requisitionId: req3.id })
      .expect(400);
    expect(JSON.stringify(error)).toContain('Kho không còn hoạt động');

    // 6b. CH01 dùng deliveryId của phiếu W2 (cửa hàng khác) → bị chặn.
    // Service ném ForbiddenException nên HTTP trả 403 (kế hoạch ghi 400);
    // đây là mã thực tế của lớp service, giữ nguyên để phản ánh đúng hành vi.
    await auth('ch01')
      .post('/api/returns')
      .send({
        deliveryId: delivery.id,
        reason: ReturnReason.OTHER,
        items: [{ productId: product.id, unitId: unit.id, quantity: 1 }],
      })
      .expect(403);
  });

  it('7) dashboard + Word export theo warehouseId=W2 chỉ lấy số liệu W2', async () => {
    const { body: summary } = await auth('admin')
      .get(`/api/dashboard/summary?warehouseId=${w2.id}`)
      .expect(200);
    expect(summary.revenue).toBe(250000);
    expect(summary.salesCount).toBe(1);

    const { body: w1Summary } = await auth('admin')
      .get(`/api/dashboard/summary?warehouseId=${w1.id}`)
      .expect(200);
    expect(w1Summary.revenue).toBe(100000);

    const res = await auth('admin')
      .get(`/api/dashboard/export-word?month=2026-12&warehouseId=${w2.id}`)
      .buffer(true)
      .parse(binaryParser)
      .expect(200);
    expect(res.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    expect(res.headers['content-disposition']).toContain(
      'bao-cao-thong-ke-2026-12-kho2.docx',
    );
    expect(res.body.subarray(0, 2).toString('ascii')).toBe('PK');

    const data = await dashboardService.getMonthlyReportData(
      { month: '2026-12', warehouseId: w2.id },
      { id: 1, username: 'admin', fullName: 'Admin', role: Role.ADMIN },
    );
    expect(data.warehouseId).toBe(w2.id);
    expect(data.warehouseCode).toBe(w2.code);
    expect(data.warehouseName).toBe(w2.name);
    expect(data.scopeLabel).toContain(w2.code);
    expect(data.isSystemWide).toBe(false);
    expect(data.summary.revenue).toBe(250000);
    expect(data.revenueByStore.map((s: any) => s.storeCode)).toEqual(['CH03']);
  });

  it('8) rule đang hiệu lực chuyển kho phục vụ CH05 từ W1 sang W2', async () => {
    const { body: rule } = await auth('admin')
      .post('/api/warehouse-rules')
      .send({ storeId: ch05.id, warehouseId: w2.id, priority: 10 })
      .expect(201);
    expect(rule.storeId).toBe(ch05.id);

    const { body: requisition } = await auth('ch05')
      .post('/api/requisitions')
      .send({ items: [{ productId: product.id, unitId: unit.id, quantity: 2 }] })
      .expect(201);
    expect(requisition.warehouseId).toBe(w2.id);

    await auth('admin')
      .patch(`/api/requisitions/${requisition.id}/approve`)
      .send({ items: [{ itemId: requisition.items[0].id, approvedQuantity: 2 }] })
      .expect(200);
    const { body: delivery } = await auth('kho2')
      .post('/api/deliveries')
      .send({ requisitionId: requisition.id })
      .expect(201);
    expect(delivery.warehouseId).toBe(w2.id);

    // ADMIN override kho khác (w1) thắng cả rule đang hiệu lực.
    const { body: overridden } = await auth('admin')
      .post('/api/requisitions')
      .send({
        storeId: ch05.id,
        warehouseId: w1.id,
        items: [{ productId: product.id, unitId: unit.id, quantity: 1 }],
      })
      .expect(201);
    expect(overridden.storeId).toBe(ch05.id);
    expect(overridden.warehouseId).toBe(w1.id);

    // Khoá rule → fallback về warehouse_id gốc của CH05 (w1).
    await auth('admin').patch(`/api/warehouse-rules/${rule.id}`)
      .send({ isActive: false }).expect(200);
    const { body: afterDisable } = await auth('ch05')
      .post('/api/requisitions')
      .send({ items: [{ productId: product.id, unitId: unit.id, quantity: 1 }] })
      .expect(201);
    expect(afterDisable.warehouseId).toBe(w1.id);
  });

  it('9) cửa hàng không được gửi warehouseId/storeId để override', async () => {
    const before = await db.manager.count(Requisition, {
      where: { storeId: ch05.id },
    });
    await auth('ch05')
      .post('/api/requisitions')
      .send({
        storeId: ch03.id,
        warehouseId: w2.id,
        items: [{ productId: product.id, unitId: unit.id, quantity: 1 }],
      })
      .expect(403);
    expect(
      await db.manager.count(Requisition, { where: { storeId: ch05.id } }),
    ).toBe(before);
  });

  it('10) rule trỏ tới kho ngừng hoạt động bị từ chối khi tạo', async () => {
    await auth('admin')
      .post('/api/warehouse-rules')
      .send({ storeId: ch05.id, warehouseId: w3.id })
      .expect(400);
  });

  it('11) QL kho W1 không huỷ được phiếu xuất PENDING của W2', async () => {
    const { body: req } = await auth('ch03')
      .post('/api/requisitions')
      .send({ items: [{ productId: product.id, unitId: unit.id, quantity: 1 }] })
      .expect(201);
    await auth('admin')
      .patch(`/api/requisitions/${req.id}/approve`)
      .send({ items: [{ itemId: req.items[0].id, approvedQuantity: 1 }] })
      .expect(200);
    const { body: pending } = await auth('kho2')
      .post('/api/deliveries')
      .send({ requisitionId: req.id })
      .expect(201);

    await auth('khohang').patch(`/api/deliveries/${pending.id}/cancel`).expect(403);
    const row = await db.manager.findOneBy(Delivery, { id: pending.id });
    expect(row?.status).toBe('PENDING');

    // Kho của phiếu vẫn huỷ được.
    await auth('kho2').patch(`/api/deliveries/${pending.id}/cancel`).expect(200);
    const cancelled = await db.manager.findOneBy(Delivery, { id: pending.id });
    expect(cancelled?.status).toBe('CANCELLED');
  });

  it('12) ADMIN không nhập kho được vào kho ngừng hoạt động', async () => {
    await auth('admin')
      .post('/api/stock-imports')
      .send({
        locationId: w3.id,
        items: [{ productId: product.id, unitId: unit.id, quantity: 1 }],
      })
      .expect(400);
    expect(await stockAt(w3.id)).toBe(0);
  });

  it('13) không gán được tài khoản vào cửa hàng/kho ngừng hoạt động', async () => {
    await auth('admin')
      .post('/api/users')
      .send({
        username: 'tmp_ql_kho3',
        password: 'Test@123',
        fullName: 'QL kho 3',
        role: Role.WAREHOUSE_MANAGER,
        locationId: w3.id,
      })
      .expect(400);

    const inactiveStore = await db.manager.save(Location, {
      code: 'CH99',
      name: 'Cửa hàng ngừng',
      type: LocationType.STORE,
      warehouseId: w1.id,
      isActive: false,
    });
    await auth('admin')
      .post('/api/users')
      .send({
        username: 'tmp_ch99',
        password: 'Test@123',
        fullName: 'CH99',
        role: Role.STORE_MANAGER,
        locationId: inactiveStore.id,
      })
      .expect(400);
  });
});
