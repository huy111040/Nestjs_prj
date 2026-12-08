/**
 * Đăng ký ReturnsService với repository phiếu trả, sản phẩm, ĐVT, địa điểm,
 * phiếu xuất (truy vết gốc); phụ thuộc InventoriesModule để trừ/cộng tồn kho.
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Delivery } from '../../entities/delivery.entity';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { StockReturnItem } from '../../entities/stock-return-item.entity';
import { StockReturn } from '../../entities/stock-return.entity';
import { InventoriesModule } from '../inventories/inventories.module';
import { EventsModule } from '../events/events.module';
import { ReturnsController } from './returns.controller';
import { ReturnsService } from './returns.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StockReturn,
      StockReturnItem,
      Product,
      ProductUnit,
      Location,
      Delivery,
    ]),
    InventoriesModule,
    EventsModule,
  ],
  controllers: [ReturnsController],
  providers: [ReturnsService],
  exports: [ReturnsService],
})
export class ReturnsModule {}
