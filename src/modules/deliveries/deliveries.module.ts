/**
 * Đăng ký DeliveriesService với repository phiếu xuất, đề nghị, địa điểm, ĐVT;
 * phụ thuộc InventoriesModule để trừ/cộng tồn kho.
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeliveryItem } from '../../entities/delivery-item.entity';
import { Delivery } from '../../entities/delivery.entity';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Requisition } from '../../entities/requisition.entity';
import { InventoriesModule } from '../inventories/inventories.module';
import { EventsModule } from '../events/events.module';
import { DeliveriesController } from './deliveries.controller';
import { DeliveriesService } from './deliveries.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Delivery,
      DeliveryItem,
      Requisition,
      Location,
      ProductUnit,
    ]),
    InventoriesModule,
    EventsModule,
  ],
  controllers: [DeliveriesController],
  providers: [DeliveriesService],
  exports: [DeliveriesService],
})
export class DeliveriesModule {}
