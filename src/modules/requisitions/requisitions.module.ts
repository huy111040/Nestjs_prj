/**
 * Đăng ký RequisitionsService với repository đề nghị, sản phẩm, ĐVT và địa điểm;
 * export service để module xuất kho dùng lại.
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { RequisitionItem } from '../../entities/requisition-item.entity';
import { Requisition } from '../../entities/requisition.entity';
import { RequisitionsController } from './requisitions.controller';
import { RequisitionsService } from './requisitions.service';
import { EventsModule } from '../events/events.module';
import { WarehouseRulesModule } from '../warehouse-rules/warehouse-rules.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Requisition,
      RequisitionItem,
      Product,
      ProductUnit,
      Location,
    ]),
    EventsModule,
    WarehouseRulesModule,
  ],
  controllers: [RequisitionsController],
  providers: [RequisitionsService],
  exports: [RequisitionsService],
})
export class RequisitionsModule {}
