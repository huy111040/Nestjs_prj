/**
 * Đăng ký StockImportsService với repository phiếu nhập, sản phẩm và địa điểm;
 * phụ thuộc InventoriesModule để cộng tồn kho.
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { StockImportItem } from '../../entities/stock-import-item.entity';
import { StockImport } from '../../entities/stock-import.entity';
import { InventoriesModule } from '../inventories/inventories.module';
import { EventsModule } from '../events/events.module';
import { StockImportsController } from './stock-imports.controller';
import { StockImportsService } from './stock-imports.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StockImport,
      StockImportItem,
      Product,
      ProductUnit,
      Location,
    ]),
    InventoriesModule,
    EventsModule,
  ],
  controllers: [StockImportsController],
  providers: [StockImportsService],
  exports: [StockImportsService],
})
export class StockImportsModule {}
