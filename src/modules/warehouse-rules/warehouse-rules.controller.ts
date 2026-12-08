/**
 * Endpoint quản lý quy tắc phục vụ kho — chỉ ADMIN. QL kho/cửa hàng chỉ thấy
 * kết quả của rule thông qua kho ghi trên đề nghị/phieu xuất của mình.
 */

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '../../common/enums/role.enum';
import { Roles } from '../../decorators/roles.decorator';
import { CreateWarehouseRuleDto } from './dto/create-warehouse-rule.dto';
import { QueryWarehouseRulesDto } from './dto/query-warehouse-rules.dto';
import { UpdateWarehouseRuleDto } from './dto/update-warehouse-rule.dto';
import { WarehouseRulesService } from './warehouse-rules.service';

@Controller('warehouse-rules')
@Roles(Role.ADMIN)
export class WarehouseRulesController {
  constructor(private readonly warehouseRulesService: WarehouseRulesService) {}

  @Get()
  findAll(@Query() query: QueryWarehouseRulesDto) {
    return this.warehouseRulesService.findAll(query);
  }

  @Post()
  create(@Body() dto: CreateWarehouseRuleDto) {
    return this.warehouseRulesService.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateWarehouseRuleDto,
  ) {
    return this.warehouseRulesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.warehouseRulesService.remove(id);
  }
}
