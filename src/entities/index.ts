/**
 * Tập trung export entity và mảng `entities` dùng để đăng ký với TypeORM.
 */

import { Category } from './category.entity';
import { Delivery } from './delivery.entity';
import { DeliveryItem } from './delivery-item.entity';
import { DocumentNumber } from './document-number.entity';
import { IdempotencyRequest } from './idempotency-request.entity';
import { Inventory } from './inventory.entity';
import { InventoryTransaction } from './inventory-transaction.entity';
import { Location } from './location.entity';
import { Product } from './product.entity';
import { ProductUnit } from './product-unit.entity';
import { Requisition } from './requisition.entity';
import { RequisitionItem } from './requisition-item.entity';
import { Sale } from './sale.entity';
import { SaleItem } from './sale-item.entity';
import { StockImport } from './stock-import.entity';
import { StockImportItem } from './stock-import-item.entity';
import { StockReturn } from './stock-return.entity';
import { StockReturnItem } from './stock-return-item.entity';
import { StoreWarehouseRule } from './store-warehouse-rule.entity';
import { Unit } from './unit.entity';
import { User } from './user.entity';

export {
  Category,
  Delivery,
  DeliveryItem,
  DocumentNumber,
  IdempotencyRequest,
  Inventory,
  InventoryTransaction,
  Location,
  Product,
  ProductUnit,
  Requisition,
  RequisitionItem,
  Sale,
  SaleItem,
  StockImport,
  StockImportItem,
  StockReturn,
  StockReturnItem,
  StoreWarehouseRule,
  Unit,
  User,
};

export const entities = [
  User,
  Location,
  Category,
  Unit,
  Product,
  ProductUnit,
  Inventory,
  InventoryTransaction,
  StockImport,
  StockImportItem,
  Requisition,
  RequisitionItem,
  Delivery,
  DeliveryItem,
  DocumentNumber,
  IdempotencyRequest,
  StockReturn,
  StockReturnItem,
  Sale,
  SaleItem,
  StoreWarehouseRule,
];
