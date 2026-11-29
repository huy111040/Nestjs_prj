/**
 * Endpoint báo cáo: tổng quan, doanh thu theo cửa hàng, xu hướng doanh thu, cơ
 * cấu nhóm hàng xuất kho và top sản phẩm - chỉ dành cho khối văn phòng.
 */

import { Controller, Get, Query } from '@nestjs/common';
import { BACK_OFFICE } from '../../common/constants/role-groups';
import { AuthUser, CurrentUser } from '../../decorators/current-user.decorator';
import { Roles } from '../../decorators/roles.decorator';
import { DashboardService } from './dashboard.service';
import {
  QueryDashboardDto,
  QueryRevenueTrendDto,
  QueryTopProductsDto,
} from './dto/query-dashboard.dto';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @Roles(...BACK_OFFICE)
  summary(
    @Query() query: QueryDashboardDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.dashboardService.summary(query, user);
  }

  @Get('revenue-by-store')
  @Roles(...BACK_OFFICE)
  revenueByStore(
    @Query() query: QueryDashboardDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.dashboardService.revenueByStore(query, user);
  }

  @Get('revenue-trend')
  @Roles(...BACK_OFFICE)
  revenueTrend(
    @Query() query: QueryRevenueTrendDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.dashboardService.revenueTrend(query, user);
  }

  @Get('category-structure')
  @Roles(...BACK_OFFICE)
  categoryStructure(
    @Query() query: QueryDashboardDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.dashboardService.categoryStructure(query, user);
  }

  @Get('top-products')
  @Roles(...BACK_OFFICE)
  topProducts(
    @Query() query: QueryTopProductsDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.dashboardService.topProducts(query, user);
  }
}
