/** Đăng ký CRUD quy tắc phục vụ và service resolve kho cho đề nghị. */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Location } from '../../entities/location.entity';
import { StoreWarehouseRule } from '../../entities/store-warehouse-rule.entity';
import { WarehouseRulesController } from './warehouse-rules.controller';
import { WarehouseRulesService } from './warehouse-rules.service';

@Module({
  imports: [TypeOrmModule.forFeature([StoreWarehouseRule, Location])],
  controllers: [WarehouseRulesController],
  providers: [WarehouseRulesService],
  exports: [WarehouseRulesService],
})
export class WarehouseRulesModule {}
