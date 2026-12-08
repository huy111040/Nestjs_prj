/**
 * Script nạp dữ liệu mẫu cho toàn bộ hệ thống.
 *
 * Xoá sạch 18 bảng rồi tạo lại theo thứ tự: địa điểm, nhóm hàng, ĐVT, sản phẩm,
 * tài khoản, phiếu nhập kho, và các phiếu của luồng cấp hàng - xuất kho - nhận
 * hàng - trả hàng - bán hàng. Chạy bằng npm run seed.
 */

import 'reflect-metadata';
import * as bcrypt from 'bcryptjs';
import { DeliveryStatus } from '../../common/enums/delivery-status.enum';
import { InventoryTransactionType } from '../../common/enums/inventory-transaction-type.enum';
import { LocationType } from '../../common/enums/location-type.enum';
import { RequisitionStatus } from '../../common/enums/requisition-status.enum';
import { ReturnStatus } from '../../common/enums/return-status.enum';
import { Role } from '../../common/enums/role.enum';
import { SaleStatus } from '../../common/enums/sale-status.enum';
import { calculateRevenue, roundMoney } from '../../common/utils/revenue';
import { toBaseQuantity } from '../../common/utils/unit-conversion';
import { Category } from '../../entities/category.entity';
import { DeliveryItem } from '../../entities/delivery-item.entity';
import { Delivery } from '../../entities/delivery.entity';
import { InventoryTransaction } from '../../entities/inventory-transaction.entity';
import { Inventory } from '../../entities/inventory.entity';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { RequisitionItem } from '../../entities/requisition-item.entity';
import { Requisition } from '../../entities/requisition.entity';
import { SaleItem } from '../../entities/sale-item.entity';
import { Sale } from '../../entities/sale.entity';
import { StockImportItem } from '../../entities/stock-import-item.entity';
import { StockImport } from '../../entities/stock-import.entity';
import { StockReturnItem } from '../../entities/stock-return-item.entity';
import { StockReturn } from '../../entities/stock-return.entity';
import { Unit } from '../../entities/unit.entity';
import { User } from '../../entities/user.entity';
import { AppDataSource } from '../data-source';
import { categorySeeds } from './data/categories.seed';
import { locationSeeds } from './data/locations.seed';
import {
  deliverySeeds,
  requisitionSeeds,
  returnSeeds,
} from './data/phase2.seed';
import { productSeeds } from './data/products.seed';
import { saleSeeds } from './data/sales.seed';
import { stockImportSeeds } from './data/stock-imports.seed';
import { unitSeeds } from './data/units.seed';
import { userSeeds } from './data/users.seed';

const TABLES = [
  'idempotency_requests',
  'document_numbers',
  'sale_items',
  'sales',
  'return_items',
  'returns',
  'delivery_items',
  'deliveries',
  'requisition_items',
  'requisitions',
  'inventory_transactions',
  'stock_import_items',
  'stock_imports',
  'inventories',
  'product_units',
  'products',
  'users',
  'locations',
  'categories',
  'units',
];

function buildCode(prefix: string, index: number) {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(
    2,
    '0',
  )}${String(now.getDate()).padStart(2, '0')}`;
  return `${prefix}${datePart}${String(index).padStart(3, '0')}`;
}

function buildImportCode(index: number) {
  return buildCode('PN', index);
}

async function truncateAll() {
  await AppDataSource.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const table of TABLES) {
    await AppDataSource.query(`TRUNCATE TABLE \`${table}\``);
  }
  await AppDataSource.query('SET FOREIGN_KEY_CHECKS = 1');
}

async function seed() {
  await AppDataSource.initialize();
  console.log('✅ Đã kết nối MySQL');
  console.log('🧹 Đang xoá dữ liệu cũ...');
  await truncateAll();

  // ===== Địa điểm =====
  const locationRepo = AppDataSource.getRepository(Location);
  // Tạo 2 pha: kho trước rồi mới tới cửa hàng để gán warehouseId đã sinh id.
  const warehouseSeeds = locationSeeds.filter(
    (seed) => seed.type === LocationType.WAREHOUSE,
  );
  const storeSeeds = locationSeeds.filter(
    (seed) => seed.type === LocationType.STORE,
  );
  const warehouses = await locationRepo.save(
    warehouseSeeds.map((seed) => locationRepo.create(seed)),
  );
  const warehouseByCode = new Map(
    warehouses.map((warehouse) => [warehouse.code, warehouse]),
  );
  const storeLocations: Location[] = [];
  for (const seed of storeSeeds) {
    const { warehouseCode, ...locationData } = seed;
    const parentWarehouse = warehouseCode
      ? warehouseByCode.get(warehouseCode)
      : undefined;
    if (warehouseCode && !parentWarehouse) {
      throw new Error(
        `Không tìm thấy kho "${warehouseCode}" cho cửa hàng ${seed.code}`,
      );
    }
    storeLocations.push(
      locationRepo.create({
        ...locationData,
        warehouseId: parentWarehouse?.id ?? null,
      }),
    );
  }
  const stores = await locationRepo.save(storeLocations);
  const locations = [...warehouses, ...stores];
  const locationByCode = new Map(
    locations.map((location) => [location.code, location]),
  );
  const warehouse = locationByCode.get('KHO_TT');
  if (!warehouse) {
    throw new Error('Không tìm thấy kho trung tâm KHO_TT');
  }
  console.log(`✅ Đã tạo ${locations.length} kho/cửa hàng`);

  // ===== Nhóm hàng =====
  const categoryRepo = AppDataSource.getRepository(Category);
  const categories = await categoryRepo.save(
    categorySeeds.map((seed) => categoryRepo.create(seed)),
  );
  const categoryByName = new Map(
    categories.map((category) => [category.name, category]),
  );
  console.log(`✅ Đã tạo ${categories.length} nhóm hàng`);

  // ===== Đơn vị tính =====
  const unitRepo = AppDataSource.getRepository(Unit);
  const units = await unitRepo.save(
    unitSeeds.map((seed) => unitRepo.create(seed)),
  );
  const unitByName = new Map(units.map((unit) => [unit.name, unit]));
  console.log(`✅ Đã tạo ${units.length} đơn vị tính`);

  // ===== Sản phẩm =====
  const productRepo = AppDataSource.getRepository(Product);
  const productUnitRepo = AppDataSource.getRepository(ProductUnit);

  const products: Product[] = [];
  for (const seed of productSeeds) {
    const category = categoryByName.get(seed.category);
    const baseUnit = unitByName.get(seed.baseUnit);
    if (!category) {
      throw new Error(`Không tìm thấy nhóm hàng "${seed.category}"`);
    }
    if (!baseUnit) {
      throw new Error(`Không tìm thấy đơn vị "${seed.baseUnit}"`);
    }

    products.push(
      productRepo.create({
        sku: seed.sku,
        name: seed.name,
        categoryId: category.id,
        baseUnitId: baseUnit.id,
        isActive: true,
      }),
    );
  }
  await productRepo.save(products);
  const productBySku = new Map(products.map((product) => [product.sku, product]));

  const productUnits: ProductUnit[] = [];
  for (const seed of productSeeds) {
    const product = productBySku.get(seed.sku);
    if (!product) {
      throw new Error(`Không tìm thấy sản phẩm "${seed.sku}"`);
    }
    for (const unitSeed of seed.units) {
      const unit = unitByName.get(unitSeed.unit);
      if (!unit) {
        throw new Error(`Không tìm thấy đơn vị "${unitSeed.unit}"`);
      }
      productUnits.push(
        productUnitRepo.create({
          productId: product.id,
          unitId: unit.id,
          factor: unitSeed.factor,
          price: unitSeed.price,
        }),
      );
    }
  }
  await productUnitRepo.save(productUnits);
  const productUnitByKey = new Map(
    productUnits.map((productUnit) => [
      `${productUnit.productId}:${productUnit.unitId}`,
      productUnit,
    ]),
  );
  console.log(
    `✅ Đã tạo ${products.length} sản phẩm và ${productUnits.length} cấu hình đơn vị`,
  );

  // ===== Người dùng =====
  const userRepo = AppDataSource.getRepository(User);
  const users: User[] = [];
  for (const seed of userSeeds) {
    users.push(
      userRepo.create({
        username: seed.username,
        passwordHash: await bcrypt.hash(seed.password, 10),
        fullName: seed.fullName,
        role: seed.role,
        locationId: seed.locationCode
          ? locationByCode.get(seed.locationCode)?.id ?? null
          : null,
        isActive: true,
      }),
    );
  }
  await userRepo.save(users);
  const admin = users.find((user) => user.role === Role.ADMIN);
  if (!admin) {
    throw new Error('Không tìm thấy tài khoản admin');
  }
  console.log(`✅ Đã tạo ${users.length} tài khoản`);

  // ===== Phiếu nhập kho mẫu =====
  const importRepo = AppDataSource.getRepository(StockImport);
  const importItemRepo = AppDataSource.getRepository(StockImportItem);
  const inventoryRepo = AppDataSource.getRepository(Inventory);
  const transactionRepo = AppDataSource.getRepository(InventoryTransaction);

  let importIndex = 1;
  for (const seed of stockImportSeeds) {
    const importLocation = locationByCode.get(seed.warehouseCode ?? 'KHO_TT');
    if (!importLocation) {
      throw new Error(
        `Không tìm thấy kho "${seed.warehouseCode ?? 'KHO_TT'}" cho phiếu nhập`,
      );
    }
    const code = buildImportCode(importIndex);
    const importEntity = importRepo.create({
      code,
      locationId: importLocation.id,
      note: seed.note,
      createdBy: admin.id,
    });
    await importRepo.save(importEntity);

    for (const item of seed.items) {
      const product = productBySku.get(item.sku);
      const unit = unitByName.get(item.unit);
      if (!product || !unit) {
        throw new Error(`Không tìm thấy sản phẩm/đơn vị cho ${item.sku}`);
      }

      const productUnit = productUnitByKey.get(`${product.id}:${unit.id}`);
      if (!productUnit) {
        throw new Error(
          `Sản phẩm ${item.sku} không có đơn vị ${item.unit}`,
        );
      }

      const baseQuantity = toBaseQuantity(item.quantity, productUnit.factor);

      await importItemRepo.save(
        importItemRepo.create({
          importId: importEntity.id,
          productId: product.id,
          unitId: unit.id,
          quantity: item.quantity,
          baseQuantity,
        }),
      );

      let inventory = await inventoryRepo.findOne({
        where: { locationId: importLocation.id, productId: product.id },
      });
      if (!inventory) {
        inventory = inventoryRepo.create({
          locationId: importLocation.id,
          productId: product.id,
          quantity: baseQuantity,
        });
      } else {
        inventory.quantity = Number(inventory.quantity) + baseQuantity;
      }
      await inventoryRepo.save(inventory);

      await transactionRepo.save(
        transactionRepo.create({
          locationId: importLocation.id,
          productId: product.id,
          quantityChange: baseQuantity,
          type: InventoryTransactionType.IMPORT,
          refType: 'STOCK_IMPORT',
          refId: importEntity.id,
          note: `Nhập kho theo phiếu ${code}`,
          createdBy: admin.id,
        }),
      );
    }

    importIndex += 1;
  }

  const inventoryCount = await inventoryRepo.count();
  console.log(
    `✅ Đã tạo ${stockImportSeeds.length} phiếu nhập và ${inventoryCount} dòng tồn kho`,
  );

  // ===== Nghiệp vụ Phase 2: đề nghị - xuất kho - nhận hàng - trả hàng =====
  const userByName = new Map(users.map((user) => [user.username, user]));
  const requisitionRepo = AppDataSource.getRepository(Requisition);
  const requisitionItemRepo = AppDataSource.getRepository(RequisitionItem);
  const deliveryRepo = AppDataSource.getRepository(Delivery);
  const deliveryItemRepo = AppDataSource.getRepository(DeliveryItem);
  const returnRepo = AppDataSource.getRepository(StockReturn);
  const returnItemRepo = AppDataSource.getRepository(StockReturnItem);

  const getUser = (username: string) => {
    const user = userByName.get(username);
    if (!user) {
      throw new Error(`Không tìm thấy tài khoản "${username}"`);
    }
    return user;
  };

  const getLocation = (code: string) => {
    const location = locationByCode.get(code);
    if (!location) {
      throw new Error(`Không tìm thấy địa điểm "${code}"`);
    }
    return location;
  };

  const resolveProductUnit = (sku: string, unitName: string) => {
    const product = productBySku.get(sku);
    const unit = unitByName.get(unitName);
    if (!product || !unit) {
      throw new Error(`Không tìm thấy sản phẩm/đơn vị cho ${sku}`);
    }
    const productUnit = productUnitByKey.get(`${product.id}:${unit.id}`);
    if (!productUnit) {
      throw new Error(`Sản phẩm ${sku} không có đơn vị ${unitName}`);
    }
    return { product, unit, productUnit };
  };

  const adjust = async (params: {
    locationId: number;
    productId: number;
    quantityChange: number;
    type: InventoryTransactionType;
    refType: string;
    refId: number;
    note: string;
    createdBy: number;
  }) => {
    let inventory = await inventoryRepo.findOne({
      where: {
        locationId: params.locationId,
        productId: params.productId,
      },
    });

    if (!inventory) {
      inventory = inventoryRepo.create({
        locationId: params.locationId,
        productId: params.productId,
        quantity: params.quantityChange,
      });
    } else {
      inventory.quantity = Number(inventory.quantity) + params.quantityChange;
    }
    await inventoryRepo.save(inventory);

    await transactionRepo.save(
      transactionRepo.create({
        locationId: params.locationId,
        productId: params.productId,
        quantityChange: params.quantityChange,
        type: params.type,
        refType: params.refType,
        refId: params.refId,
        note: params.note,
        createdBy: params.createdBy,
      }),
    );
  };

  // --- Đề nghị cấp hàng ---
  const requisitionByIndex = new Map<number, Requisition>();
  for (const seed of requisitionSeeds) {
    const store = getLocation(seed.storeCode);
    const creator = getUser(seed.createdBy);
    const approver = seed.approvedBy ? getUser(seed.approvedBy) : null;

    if (store.warehouseId === null || store.warehouseId === undefined) {
      throw new Error(
        `Cửa hàng ${seed.storeCode} chưa được gắn kho phục vụ cho đề nghị ${seed.codeIndex}`,
      );
    }

    const requisition = requisitionRepo.create({
      code: buildCode('DN', seed.codeIndex),
      storeId: store.id,
      warehouseId: store.warehouseId,
      status: seed.status,
      note: seed.note,
      createdBy: creator.id,
      approvedBy: approver?.id ?? null,
      approvedAt: approver ? new Date() : null,
      rejectReason: seed.rejectReason ?? null,
    });
    await requisitionRepo.save(requisition);

    for (const item of seed.items) {
      const { product, unit, productUnit } = resolveProductUnit(
        item.sku,
        item.unit,
      );
      const approvedQuantity = item.approvedQuantity ?? null;

      await requisitionItemRepo.save(
        requisitionItemRepo.create({
          requisitionId: requisition.id,
          productId: product.id,
          unitId: unit.id,
          quantity: item.quantity,
          baseQuantity: toBaseQuantity(item.quantity, productUnit.factor),
          approvedQuantity,
          approvedBaseQuantity:
            approvedQuantity === null
              ? null
              : toBaseQuantity(approvedQuantity, productUnit.factor),
        }),
      );
    }

    requisitionByIndex.set(seed.codeIndex, requisition);
  }
  console.log(`✅ Đã tạo ${requisitionSeeds.length} đề nghị cấp hàng`);

  // --- Phiếu xuất kho ---
  const deliveryByIndex = new Map<number, Delivery>();
  for (const seed of deliverySeeds) {
    const store = getLocation(seed.storeCode);
    const requisition = requisitionByIndex.get(seed.requisitionIndex);
    if (!requisition) {
      throw new Error(
        `Không tìm thấy đề nghị #${seed.requisitionIndex} cho phiếu xuất`,
      );
    }
    const creator = getUser(seed.createdBy);
    const approver = seed.approvedBy ? getUser(seed.approvedBy) : null;
    const receiver = seed.receivedBy ? getUser(seed.receivedBy) : null;
    const parentDelivery =
      seed.parentDeliveryIndex === undefined
        ? null
        : deliveryByIndex.get(seed.parentDeliveryIndex);
    if (seed.parentDeliveryIndex !== undefined && !parentDelivery) {
      throw new Error(
        `Không tìm thấy phiếu xuất gốc #${seed.parentDeliveryIndex}`,
      );
    }

    const delivery = deliveryRepo.create({
      code: buildCode('PX', seed.codeIndex),
      requisitionId: requisition.id,
      warehouseId: requisition.warehouseId,
      storeId: store.id,
      parentDeliveryId: parentDelivery?.id ?? null,
      status: seed.status,
      note: seed.note,
      createdBy: creator.id,
      approvedBy: approver?.id ?? null,
      approvedAt: approver ? new Date() : null,
      receivedBy: receiver?.id ?? null,
      receivedAt: receiver ? new Date() : null,
    });
    await deliveryRepo.save(delivery);

    const isOut = [
      DeliveryStatus.APPROVED,
      DeliveryStatus.PARTIALLY_RECEIVED,
      DeliveryStatus.RECEIVED,
    ].includes(seed.status);
    const isReceived = [
      DeliveryStatus.PARTIALLY_RECEIVED,
      DeliveryStatus.RECEIVED,
    ].includes(seed.status);

    for (const item of seed.items) {
      const { product, unit, productUnit } = resolveProductUnit(
        item.sku,
        item.unit,
      );
      const baseQuantity = toBaseQuantity(item.quantity, productUnit.factor);
      const receivedQuantity = item.receivedQuantity ?? null;
      const receivedBaseQuantity =
        receivedQuantity === null
          ? null
          : toBaseQuantity(receivedQuantity, productUnit.factor);

      await deliveryItemRepo.save(
        deliveryItemRepo.create({
          deliveryId: delivery.id,
          productId: product.id,
          unitId: unit.id,
          quantity: item.quantity,
          baseQuantity,
          receivedQuantity,
          receivedBaseQuantity,
          note: item.note,
        }),
      );

      if (isOut) {
        await adjust({
          locationId: delivery.warehouseId,
          productId: product.id,
          quantityChange: -baseQuantity,
          type: InventoryTransactionType.DELIVERY_OUT,
          refType: 'DELIVERY',
          refId: delivery.id,
          note: `Xuất kho theo phiếu ${delivery.code}`,
          createdBy: creator.id,
        });
      }

      if (isReceived && receivedBaseQuantity !== null) {
        await adjust({
          locationId: store.id,
          productId: product.id,
          quantityChange: receivedBaseQuantity,
          type: InventoryTransactionType.DELIVERY_IN,
          refType: 'DELIVERY',
          refId: delivery.id,
          note: `Nhận hàng theo phiếu ${delivery.code}`,
          createdBy: receiver?.id ?? creator.id,
        });
      }
    }

    deliveryByIndex.set(seed.codeIndex, delivery);
  }
  console.log(`✅ Đã tạo ${deliverySeeds.length} phiếu xuất kho`);

  // --- Phiếu trả hàng ---
  for (const seed of returnSeeds) {
    const store = getLocation(seed.storeCode);
    const sourceDelivery = deliveryByIndex.get(seed.deliveryIndex);
    if (!sourceDelivery) {
      throw new Error(
        `Không tìm thấy phiếu xuất gốc #${seed.deliveryIndex} cho phiếu trả ${seed.codeIndex}`,
      );
    }
    const creator = getUser(seed.createdBy);
    const approver = seed.approvedBy ? getUser(seed.approvedBy) : null;
    const receiver = seed.receivedBy ? getUser(seed.receivedBy) : null;

    const stockReturn = returnRepo.create({
      code: buildCode('PT', seed.codeIndex),
      storeId: store.id,
      deliveryId: sourceDelivery.id,
      warehouseId: sourceDelivery.warehouseId,
      status: seed.status,
      reason: seed.reason,
      note: seed.note,
      rejectReason: seed.rejectReason ?? null,
      createdBy: creator.id,
      approvedBy: approver?.id ?? null,
      approvedAt: approver ? new Date() : null,
      receivedBy: receiver?.id ?? null,
      receivedAt: receiver ? new Date() : null,
    });
    await returnRepo.save(stockReturn);

    const isOut = [ReturnStatus.APPROVED, ReturnStatus.RECEIVED].includes(
      seed.status,
    );
    const isReceived = seed.status === ReturnStatus.RECEIVED;

    for (const item of seed.items) {
      const { product, unit, productUnit } = resolveProductUnit(
        item.sku,
        item.unit,
      );
      const baseQuantity = toBaseQuantity(item.quantity, productUnit.factor);
      const receivedQuantity = item.receivedQuantity ?? null;
      const receivedBaseQuantity =
        receivedQuantity === null
          ? null
          : toBaseQuantity(receivedQuantity, productUnit.factor);

      await returnItemRepo.save(
        returnItemRepo.create({
          returnId: stockReturn.id,
          productId: product.id,
          unitId: unit.id,
          quantity: item.quantity,
          baseQuantity,
          receivedQuantity,
          receivedBaseQuantity,
        }),
      );

      if (isOut) {
        await adjust({
          locationId: store.id,
          productId: product.id,
          quantityChange: -baseQuantity,
          type: InventoryTransactionType.RETURN_OUT,
          refType: 'RETURN',
          refId: stockReturn.id,
          note: `Trả hàng theo phiếu ${stockReturn.code}`,
          createdBy: approver?.id ?? creator.id,
        });
      }

      if (isReceived && receivedBaseQuantity !== null) {
        await adjust({
          locationId: stockReturn.warehouseId,
          productId: product.id,
          quantityChange: receivedBaseQuantity,
          type: InventoryTransactionType.RETURN_IN,
          refType: 'RETURN',
          refId: stockReturn.id,
          note: `Kho nhận hàng trả theo phiếu ${stockReturn.code}`,
          createdBy: receiver?.id ?? creator.id,
        });
      }
    }
  }
  console.log(`✅ Đã tạo ${returnSeeds.length} phiếu trả hàng`);

  // --- Phiếu bán hàng (sản lượng bán ra) ---
  const saleRepo = AppDataSource.getRepository(Sale);
  const saleItemRepo = AppDataSource.getRepository(SaleItem);
  const now = new Date();
  const saleCodeCounts = new Map<string, number>();
  let saleItemCount = 0;

  for (const seed of saleSeeds) {
    const store = getLocation(seed.storeCode);
    const creator = getUser(seed.createdBy);
    const saleDate = new Date(
      now.getFullYear(),
      now.getMonth() - seed.monthOffset,
      seed.day,
    );
    const saleDateString = saleDate.toLocaleDateString('en-CA');
    const prefix = `BH${saleDateString.replace(/-/g, '')}`;
    const index = (saleCodeCounts.get(prefix) ?? 0) + 1;
    saleCodeCounts.set(prefix, index);
    const code = `${prefix}${String(index).padStart(3, '0')}`;

    const preparedItems: {
      productId: number;
      unitId: number;
      quantity: number;
      baseQuantity: number;
      unitPrice: number;
      revenue: number;
    }[] = [];

    for (const item of seed.items) {
      const { product, unit, productUnit } = resolveProductUnit(
        item.sku,
        item.unit,
      );
      preparedItems.push({
        productId: product.id,
        unitId: unit.id,
        quantity: item.quantity,
        baseQuantity: toBaseQuantity(item.quantity, productUnit.factor),
        unitPrice: productUnit.price,
        revenue: calculateRevenue(item.quantity, productUnit.price),
      });
    }

    const totalRevenue = preparedItems.reduce(
      (sum, item) => sum + item.revenue,
      0,
    );

    const sale = saleRepo.create({
      code,
      storeId: store.id,
      saleDate: saleDateString,
      status: SaleStatus.RECORDED,
      totalRevenue: roundMoney(totalRevenue),
      note: seed.note,
      createdBy: creator.id,
    });
    await saleRepo.save(sale);

    for (const item of preparedItems) {
      await saleItemRepo.save(
        saleItemRepo.create({ saleId: sale.id, ...item }),
      );

      await adjust({
        locationId: store.id,
        productId: item.productId,
        quantityChange: -item.baseQuantity,
        type: InventoryTransactionType.SALE,
        refType: 'SALE',
        refId: sale.id,
        note: `Bán hàng theo phiếu ${code}`,
        createdBy: creator.id,
      });
      saleItemCount += 1;
    }
  }
  console.log(
    `✅ Đã tạo ${saleSeeds.length} phiếu bán và ${saleItemCount} dòng sản phẩm`,
  );

  const finalInventoryCount = await inventoryRepo.count();
  console.log(`✅ Tổng cộng ${finalInventoryCount} dòng tồn kho sau nghiệp vụ`);

  console.log('');
  console.log('🎉 Seed hoàn tất!');
  console.log('Tài khoản demo:');
  console.log('  admin   / Admin@123  (ADMIN)');
  console.log('  khohang / Kho@123    (WAREHOUSE_MANAGER - KHO_TT)');
  console.log('  kho2    / Kho2@123   (WAREHOUSE_MANAGER - KHO_2)');
  console.log('  ch01    / Ch@123     (STORE_MANAGER - CH01)');
  console.log('  ch02    / Ch@123     (STORE_MANAGER - CH02)');
  console.log('  ch03    / Ch@123     (STORE_MANAGER - CH03)');
  console.log('  nv01    / Nv@123     (STORE_STAFF - CH01)');
  console.log('  nv02    / Nv@123     (STORE_STAFF - CH01)');
  console.log('  nv03    / Nv@123     (STORE_STAFF - CH02)');
}

async function main() {
  try {
    await seed();
  } catch (error) {
    console.error('❌ Seed thất bại:', error);
    process.exitCode = 1;
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

main();
