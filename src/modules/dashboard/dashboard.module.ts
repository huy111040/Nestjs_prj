/**
 * Đăng ký DashboardService với repository phiếu bán, dòng bán, phiếu xuất, đề
 * nghị, phiếu trả và tồn kho (chỉ đọc, không ghi).
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Delivery } from '../../entities/delivery.entity';
import { Inventory } from '../../entities/inventory.entity';
import { Location } from '../../entities/location.entity';
import { Requisition } from '../../entities/requisition.entity';
import { SaleItem } from '../../entities/sale-item.entity';
import { Sale } from '../../entities/sale.entity';
import { StockImportItem } from '../../entities/stock-import-item.entity';
import { StockImport } from '../../entities/stock-import.entity';
import { StockReturn } from '../../entities/stock-return.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Sale,
      SaleItem,
      Delivery,
      Requisition,
      StockReturn,
      Inventory,
      Location,
      StockImport,
      StockImportItem,
    ]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
  exports: [DashboardService],
})
export class DashboardModule {}
