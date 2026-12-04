/**
 * Endpoint phiếu xuất kho: xem, tạo từ đề nghị đã duyệt, duyệt (trừ tồn kho),
 * cửa hàng xác nhận nhận hàng, tạo phiếu xuất bổ sung và huỷ phiếu.
 */

import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '../../common/enums/role.enum';
import { BACK_OFFICE } from '../../common/constants/role-groups';
import { AuthUser, CurrentUser } from '../../decorators/current-user.decorator';
import { Roles } from '../../decorators/roles.decorator';
import { ConfirmDeliveryDto } from './dto/confirm-delivery.dto';
import { CreateDeliveryDto } from './dto/create-delivery.dto';
import { QueryDeliveriesDto } from './dto/query-deliveries.dto';
import { SupplementDeliveryDto } from './dto/supplement-delivery.dto';
import { DeliveriesService } from './deliveries.service';

@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly deliveriesService: DeliveriesService) {}

  @Get()
  @Roles(...BACK_OFFICE)
  findAll(
    @Query() query: QueryDeliveriesDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.deliveriesService.findAll(query, user);
  }

  @Get(':id')
  @Roles(...BACK_OFFICE)
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.deliveriesService.findOne(id, user);
  }

  @Post()
  @Roles(Role.ADMIN, Role.WAREHOUSE_MANAGER)
  create(
    @Body() dto: CreateDeliveryDto,
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.deliveriesService.create(dto, user, idempotencyKey);
  }

  @Patch(':id/approve')
  @Roles(Role.ADMIN, Role.WAREHOUSE_MANAGER)
  approve(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.deliveriesService.approve(id, user);
  }

  @Patch(':id/confirm')
  @Roles(Role.ADMIN, Role.STORE_MANAGER)
  confirm(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ConfirmDeliveryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.deliveriesService.confirm(id, dto, user);
  }

  @Post(':id/supplement')
  @Roles(Role.ADMIN, Role.WAREHOUSE_MANAGER)
  supplement(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SupplementDeliveryDto,
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.deliveriesService.supplement(id, dto, user, idempotencyKey);
  }

  @Patch(':id/cancel')
  @Roles(Role.ADMIN, Role.WAREHOUSE_MANAGER)
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.deliveriesService.cancel(id, user);
  }
}
