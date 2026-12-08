import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { config } from 'dotenv';
import { randomBytes } from 'node:crypto';
import { createConnection, Connection } from 'mysql2/promise';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { InventoryTransactionType } from '../src/common/enums/inventory-transaction-type.enum';
import { LocationType } from '../src/common/enums/location-type.enum';
import { ReturnReason } from '../src/common/enums/return-reason.enum';
import { RequisitionStatus } from '../src/common/enums/requisition-status.enum';
import { Role } from '../src/common/enums/role.enum';
import { entities } from '../src/entities';
import { Category } from '../src/entities/category.entity';
import { Inventory } from '../src/entities/inventory.entity';
import { InventoryTransaction } from '../src/entities/inventory-transaction.entity';
import { Location } from '../src/entities/location.entity';
import { Product } from '../src/entities/product.entity';
import { ProductUnit } from '../src/entities/product-unit.entity';
import { Requisition } from '../src/entities/requisition.entity';
import { Unit } from '../src/entities/unit.entity';
import { RolesGuard } from '../src/guards/roles.guard';
import { DeliveriesModule } from '../src/modules/deliveries/deliveries.module';
import { DeliveriesService } from '../src/modules/deliveries/deliveries.service';
import { RequisitionsModule } from '../src/modules/requisitions/requisitions.module';
import { ReturnsModule } from '../src/modules/returns/returns.module';
import { SalesModule } from '../src/modules/sales/sales.module';
import { StockImportsModule } from '../src/modules/stock-imports/stock-imports.module';

config();
jest.setTimeout(30000);

describe('Flow audit P1 (HTTP + MySQL)', () => {
  const database = `erp_p1_test_${randomBytes(8).toString('hex')}`;
  const dbOptions = {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USERNAME ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
  };
  let connection: Connection;
  let app: INestApplication;
  let db: DataSource;
  let deliveriesService: DeliveriesService;
  let store: Location;
  let warehouse: Location;
  let unit: Unit;
  let product: Product;
  let secondProduct: Product;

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
        RequisitionsModule,
        DeliveriesModule,
        ReturnsModule,
        SalesModule,
        StockImportsModule,
      ],
      providers: [RolesGuard],
    }).compile();

    app = module.createNestApplication();
    db = module.get(DataSource);
    deliveriesService = module.get(DeliveriesService);
    app.setGlobalPrefix('api');
    app.use((req, _res, next) => {
      const role = req.headers['x-test-role'];
      // Multi-warehouse: QL kho phải có locationId = kho đang test (closure chỉ
      // chạy khi có request, lúc này store/warehouse đã được gán ở beforeAll).
      req.user = role === Role.STORE_MANAGER
        ? { id: 1, role, locationId: store.id }
        : role === Role.WAREHOUSE_MANAGER
          ? { id: 2, role, locationId: warehouse.id }
          : { id: 2, role };
      next();
    });
    app.useGlobalGuards(module.get(RolesGuard));
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }));
    await app.init();

    store = await db.manager.save(Location, { code: 'CH', name: 'Store', type: LocationType.STORE });
    warehouse = await db.manager.save(Location, { code: 'KHO', name: 'Warehouse', type: LocationType.WAREHOUSE });
    // Multi-warehouse: cửa hàng phải gắn kho phục vụ để service suy ra kho đích.
    // Dùng update() vì save() với object literal không xác định được entity class.
    store.warehouseId = warehouse.id;
    await db.manager.update(Location, store.id, { warehouseId: warehouse.id });
    const category = await db.manager.save(Category, { name: 'Test category' });
    unit = await db.manager.save(Unit, { name: 'Unit' });
    product = await db.manager.save(Product, { sku: 'P1', name: 'Product', categoryId: category.id, baseUnitId: unit.id });
    secondProduct = await db.manager.save(Product, { sku: 'P2', name: 'Second product', categoryId: category.id, baseUnitId: unit.id });
    for (const item of [product, secondProduct]) {
      await db.manager.save(ProductUnit, { productId: item.id, unitId: unit.id, factor: 1, price: 10 });
      await db.manager.save(Inventory, [
        { locationId: warehouse.id, productId: item.id, quantity: 100 },
        { locationId: store.id, productId: item.id, quantity: 50 },
      ]);
    }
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

  function api() {
    return request(app.getHttpServer());
  }

  async function createDelivery(quantity: number, productId = product.id) {
    const { body: requisition } = await api()
      .post('/api/requisitions').set('x-test-role', Role.STORE_MANAGER)
      .send({ items: [{ productId, unitId: unit.id, quantity }] }).expect(201);
    await api().patch(`/api/requisitions/${requisition.id}/approve`)
      .set('x-test-role', Role.WAREHOUSE_MANAGER)
      .send({ items: [{ itemId: requisition.items[0].id, approvedQuantity: quantity }] }).expect(200);
    const { body: delivery } = await postDelivery(requisition.id).expect(201);
    return delivery;
  }

  function postDelivery(requisitionId: number) {
    return api().post('/api/deliveries').set('x-test-role', Role.WAREHOUSE_MANAGER).send({ requisitionId });
  }

  function approveDelivery(deliveryId: number) {
    return api().patch(`/api/deliveries/${deliveryId}/approve`).set('x-test-role', Role.WAREHOUSE_MANAGER);
  }

  function confirmDelivery(deliveryId: number, itemId: number, receivedQuantity: number) {
    return api().patch(`/api/deliveries/${deliveryId}/confirm`)
      .set('x-test-role', Role.STORE_MANAGER).send({ items: [{ itemId, receivedQuantity }] });
  }

  function supplementDelivery(deliveryId: number) {
    return api().post(`/api/deliveries/${deliveryId}/supplement`)
      .set('x-test-role', Role.WAREHOUSE_MANAGER).send({});
  }

  it('tracks actual receipts, serializes simultaneous approval and blocks duplicate supplements', async () => {
    const delivery = await createDelivery(3);
    const approvals = await Promise.all([approveDelivery(delivery.id), approveDelivery(delivery.id)]);
    expect(approvals.map(({ status }) => status).sort()).toEqual([200, 400]);
    expect(approvals.find(({ status }) => status === 200)?.body.requisition.status).toBe('IN_TRANSIT');
    expect(await db.manager.countBy(InventoryTransaction, {
      refType: 'DELIVERY', refId: delivery.id, type: InventoryTransactionType.DELIVERY_OUT,
    })).toBe(1);

    const { body: partial } = await confirmDelivery(delivery.id, delivery.items[0].id, 1).expect(200);
    expect(partial.status).toBe('PARTIALLY_RECEIVED');
    expect(partial.requisition.status).toBe('PARTIALLY_FULFILLED');
    expect(partial.canCreateSupplement).toBe(true);

    const supplements = await Promise.all([supplementDelivery(delivery.id), supplementDelivery(delivery.id)]);
    expect(supplements.map(({ status }) => status).sort()).toEqual([201, 400]);
    const supplement = supplements.find(({ status }) => status === 201)?.body;
    expect(supplement.requisition.status).toBe('SUPPLEMENT_PENDING');
    expect(supplement.items[0].quantity).toBe(2);
    const { body: primaryWithOpenSupplement } = await api().get(`/api/deliveries/${delivery.id}`)
      .set('x-test-role', Role.WAREHOUSE_MANAGER).expect(200);
    expect(primaryWithOpenSupplement.canCreateSupplement).toBe(false);
    expect(primaryWithOpenSupplement.openSupplement.id).toBe(supplement.id);

    const { body: approvedSupplement } = await approveDelivery(supplement.id).expect(200);
    expect(approvedSupplement.requisition.status).toBe('SUPPLEMENT_PENDING');
    const { body: completed } = await confirmDelivery(supplement.id, supplement.items[0].id, 2).expect(200);
    expect(completed.requisition.status).toBe('FULFILLED');
    await supplementDelivery(delivery.id).expect(400);
  });

  it('reopens a requisition after cancelling its pending primary delivery', async () => {
    const delivery = await createDelivery(2);
    const { body: cancelled } = await api().patch(`/api/deliveries/${delivery.id}/cancel`)
      .set('x-test-role', Role.WAREHOUSE_MANAGER).expect(200);
    expect(cancelled.status).toBe('CANCELLED');
    expect(cancelled.requisition.status).toBe('APPROVED');
    expect(await db.manager.countBy(InventoryTransaction, { refType: 'DELIVERY', refId: delivery.id })).toBe(0);

    const { body: replacement } = await postDelivery(delivery.requisitionId).expect(201);
    expect(replacement.id).not.toBe(delivery.id);
    expect(replacement.requisition.status).toBe('DELIVERY_CREATED');
  });

  it('reconciles legacy fulfillment states without changing inventory or ledger', async () => {
    const delivery = await createDelivery(3);
    await approveDelivery(delivery.id).expect(200);
    await db.manager.update(Requisition, { id: delivery.requisitionId }, { status: RequisitionStatus.FULFILLED });
    const warehouseStock = await db.manager.findOneByOrFail(Inventory, {
      locationId: warehouse.id, productId: product.id,
    });
    const warehouseTransactions = await db.manager.countBy(InventoryTransaction, {
      locationId: warehouse.id, productId: product.id,
    });
    await deliveriesService.onModuleInit();
    expect((await db.manager.findOneByOrFail(Requisition, { id: delivery.requisitionId })).status).toBe(RequisitionStatus.IN_TRANSIT);
    expect((await db.manager.findOneByOrFail(Inventory, {
      locationId: warehouse.id, productId: product.id,
    })).quantity).toBe(warehouseStock.quantity);
    expect(await db.manager.countBy(InventoryTransaction, {
      locationId: warehouse.id, productId: product.id,
    })).toBe(warehouseTransactions);
  });

  it('can reissue the remaining quantity after a supplement is cancelled or received short', async () => {
    const delivery = await createDelivery(3);
    await approveDelivery(delivery.id).expect(200);
    await confirmDelivery(delivery.id, delivery.items[0].id, 0.5).expect(200);
    const { body: first } = await supplementDelivery(delivery.id).expect(201);
    const { body: cancelled } = await api().patch(`/api/deliveries/${first.id}/cancel`)
      .set('x-test-role', Role.WAREHOUSE_MANAGER).expect(200);
    expect(cancelled.requisition.status).toBe('PARTIALLY_FULFILLED');

    const { body: second } = await supplementDelivery(delivery.id).expect(201);
    expect(second.items[0].quantity).toBe(2.5);
    await approveDelivery(second.id).expect(200);
    const { body: partial } = await confirmDelivery(second.id, second.items[0].id, 2.4).expect(200);
    expect(partial.status).toBe('PARTIALLY_RECEIVED');
    expect(partial.requisition.status).toBe('PARTIALLY_FULFILLED');

    const { body: final } = await supplementDelivery(delivery.id).expect(201);
    expect(final.items[0].quantity).toBe(0.1);
    await approveDelivery(final.id).expect(200);
    const { body: complete } = await confirmDelivery(final.id, final.items[0].id, 0.1).expect(200);
    expect(complete.requisition.status).toBe('FULFILLED');
  });

  it('requires all return lines and adds only the received quantities to inventory', async () => {
    // Multi-warehouse: phiếu trả phải truy vết phiếu xuất gốc đã nhận của store.
    const delivery = await createDelivery(5);
    await approveDelivery(delivery.id).expect(200);
    await confirmDelivery(delivery.id, delivery.items[0].id, 5).expect(200);
    const { body: stockReturn } = await api()
      .post('/api/returns').set('x-test-role', Role.STORE_MANAGER)
      .send({
        deliveryId: delivery.id,
        reason: ReturnReason.OTHER,
        items: [product, secondProduct].map((item) => ({ productId: item.id, unitId: unit.id, quantity: 4 })),
      }).expect(201);
    const path = `/api/returns/${stockReturn.id}`;
    await api().patch(`${path}/approve`).set('x-test-role', Role.WAREHOUSE_MANAGER).expect(200);

    const confirm = (body: object) => api().patch(`${path}/confirm`)
      .set('x-test-role', Role.WAREHOUSE_MANAGER).send(body);
    await confirm({}).expect(400);
    const items = stockReturn.items.map((item) => ({
      itemId: item.id, receivedQuantity: item.productId === product.id ? 1.5 : 0, note: 'Checked',
    }));
    await confirm({ items: items.slice(0, 1) }).expect(400);
    await confirm({ items: [{ ...items[0], receivedQuantity: 5 }, items[1]] }).expect(400);

    const before = await db.manager.findBy(Inventory, { locationId: warehouse.id });
    const { body: received } = await confirm({ items }).expect(200);
    expect(received.status).toBe('RECEIVED');
    expect(received.items).toEqual(expect.arrayContaining(items.map(({ itemId, ...item }) => (
      expect.objectContaining({ id: itemId, ...item })
    ))));
    for (const inventory of before) {
      const current = await db.manager.findOneByOrFail(Inventory, { id: inventory.id });
      expect(current.quantity).toBe(inventory.quantity + (inventory.productId === product.id ? 1.5 : 0));
    }
  });

  it('replays a concurrent stock import with the same Idempotency-Key', async () => {
    const postImport = (quantity: number) => api().post('/api/stock-imports')
      .set('x-test-role', Role.WAREHOUSE_MANAGER)
      .set('Idempotency-Key', 'p1-test-stock-import')
      .send({ locationId: warehouse.id, items: [{ productId: product.id, unitId: unit.id, quantity }] });
    const [first, retry] = await Promise.all([postImport(2).expect(201), postImport(2).expect(201)]);
    expect(first.body.id).toBe(retry.body.id);
    await postImport(3).expect(409);
    expect(await db.manager.countBy(InventoryTransaction, {
      refType: 'STOCK_IMPORT', refId: first.body.id, type: InventoryTransactionType.IMPORT,
    })).toBe(1);
  });

  it('creates distinct stock imports concurrently even when the inventory row is absent', async () => {
    const category = await db.manager.findOneByOrFail(Category, { name: 'Test category' });
    const newProduct = await db.manager.save(Product, {
      sku: 'P3', name: 'New product', categoryId: category.id, baseUnitId: unit.id,
    });
    await db.manager.save(ProductUnit, { productId: newProduct.id, unitId: unit.id, factor: 1, price: 10 });
    const postImport = (quantity: number) => api().post('/api/stock-imports')
      .set('x-test-role', Role.WAREHOUSE_MANAGER)
      .set('Idempotency-Key', `p1-import-${quantity}`)
      .send({ locationId: warehouse.id, items: [{ productId: newProduct.id, unitId: unit.id, quantity }] });
    const [first, second] = await Promise.all([postImport(2).expect(201), postImport(3).expect(201)]);
    expect(first.body.code).not.toBe(second.body.code);
    const warehouseStock = await db.manager.findOneByOrFail(Inventory, {
      locationId: warehouse.id, productId: newProduct.id,
    });
    expect(warehouseStock.quantity).toBe(5);

    const firstDelivery = await createDelivery(2, newProduct.id);
    const secondDelivery = await createDelivery(3, newProduct.id);
    await approveDelivery(firstDelivery.id).expect(200);
    await approveDelivery(secondDelivery.id).expect(200);
    await Promise.all([
      confirmDelivery(firstDelivery.id, firstDelivery.items[0].id, 2).expect(200),
      confirmDelivery(secondDelivery.id, secondDelivery.items[0].id, 3).expect(200),
    ]);
    const storeStock = await db.manager.findOneByOrFail(Inventory, {
      locationId: store.id, productId: newProduct.id,
    });
    expect(storeStock.quantity).toBe(5);
  });

  it('restores stock once when two requests cancel the same sale', async () => {
    const { body: sale } = await api().post('/api/sales').set('x-test-role', Role.STORE_MANAGER)
      .send({ items: [{ productId: product.id, unitId: unit.id, quantity: 2 }] }).expect(201);
    const stock = { locationId: store.id, productId: product.id };
    const beforeCancel = await db.manager.findOneByOrFail(Inventory, stock);
    const cancel = () => api().patch(`/api/sales/${sale.id}/cancel`).set('x-test-role', Role.STORE_MANAGER)
      .send({ reason: 'Duplicate cancellation test' });
    const results = await Promise.all([cancel(), cancel()]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 400]);
    const afterCancel = await db.manager.findOneByOrFail(Inventory, stock);
    expect(afterCancel.quantity).toBe(beforeCancel.quantity + 2);
  });
});
