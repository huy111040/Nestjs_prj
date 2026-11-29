/**
 * Đăng ký InventoriesService với repository Inventory/InventoryTransaction và
 * export service để các module nhập kho, xuất kho, trả hàng, bán hàng dùng lại.
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InventoryTransaction } from '../../entities/inventory-transaction.entity';
import { Inventory } from '../../entities/inventory.entity';
import { InventoriesController } from './inventories.controller';
import { InventoriesService } from './inventories.service';

@Module({
  imports: [TypeOrmModule.forFeature([Inventory, InventoryTransaction])],
  controllers: [InventoriesController],
  providers: [InventoriesService],
  exports: [InventoriesService],
})
export class InventoriesModule {}
