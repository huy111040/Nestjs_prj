/**
 * Endpoint tồn kho: GET /inventories cho mọi vai trò đã đăng nhập và
 * GET /inventories/history (lịch sử giao dịch) chỉ dành cho khối văn phòng.
 */

import { Controller, Get, Query } from '@nestjs/common';
import { ALL_STAFF, BACK_OFFICE } from '../../common/constants/role-groups';
import { CurrentUser, AuthUser } from '../../decorators/current-user.decorator';
import { Roles } from '../../decorators/roles.decorator';
import { QueryInventoriesDto } from './dto/query-inventories.dto';
import { QueryInventoryHistoryDto } from './dto/query-inventory-history.dto';
import { InventoriesService } from './inventories.service';

@Controller('inventories')
export class InventoriesController {
  constructor(private readonly inventoriesService: InventoriesService) {}

  /**
   * Số tồn hiện tại. Nhân viên bán hàng được xem nhưng bị ép về cửa hàng mình
   * để tra nhanh mặt hàng còn bán được tại quầy.
   */
  @Get()
  @Roles(...ALL_STAFF)
  findAll(
    @Query() query: QueryInventoriesDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.inventoriesService.findAll(query, user);
  }

  /**
   * Lịch sử nhập/xuất/trả/bán là số liệu vận hành nên chỉ dành cho quản trị viên,
   * quản lý kho và quản lý cửa hàng. Nhân viên bán hàng chỉ cần số tồn hiện tại.
   */
  @Get('history')
  @Roles(...BACK_OFFICE)
  findHistory(
    @Query() query: QueryInventoryHistoryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.inventoriesService.findHistory(query, user);
  }
}
