/**
 * Endpoint phiếu nhập kho: xem danh sách/chi tiết và tạo phiếu.
 *
 * Toàn bộ controller chỉ dành cho ADMIN và quản lý kho.
 */

import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '../../common/enums/role.enum';
import { AuthUser, CurrentUser } from '../../decorators/current-user.decorator';
import { Roles } from '../../decorators/roles.decorator';
import { CreateStockImportDto } from './dto/create-stock-import.dto';
import { QueryStockImportsDto } from './dto/query-stock-imports.dto';
import { StockImportsService } from './stock-imports.service';

@Controller('stock-imports')
@Roles(Role.ADMIN, Role.WAREHOUSE_MANAGER)
export class StockImportsController {
  constructor(private readonly stockImportsService: StockImportsService) {}

  @Get()
  findAll(@Query() query: QueryStockImportsDto, @CurrentUser() user: AuthUser) {
    return this.stockImportsService.findAll(query, user);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.stockImportsService.findOne(id);
  }

  @Post()
  create(
    @Body() dto: CreateStockImportDto,
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.stockImportsService.create(dto, user, idempotencyKey);
  }
}
