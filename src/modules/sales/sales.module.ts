/**
 * Đăng ký SalesService với repository phiếu bán, sản phẩm, ĐVT, địa điểm, tồn kho,
 * người dùng; phụ thuộc InventoriesModule để trừ/hoàn tồn.
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Location } from '../../entities/location.entity';
import { Inventory } from '../../entities/inventory.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { SaleItem } from '../../entities/sale-item.entity';
import { Sale } from '../../entities/sale.entity';
import { User } from '../../entities/user.entity';
import { InventoriesModule } from '../inventories/inventories.module';
import { EventsModule } from '../events/events.module';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Sale,
      SaleItem,
      Product,
      ProductUnit,
      Location,
      Inventory,
      User,
    ]),
    InventoriesModule,
    EventsModule,
  ],
  controllers: [SalesController],
  providers: [SalesService],
  exports: [SalesService],
})
export class SalesModule {}
