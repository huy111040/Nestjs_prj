/**
 * Endpoint đề nghị cấp hàng: cửa hàng tạo và huỷ đề nghị, kho xem, duyệt hoặc
 * từ chối.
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
import { ApproveRequisitionDto } from './dto/approve-requisition.dto';
import { CreateRequisitionDto } from './dto/create-requisition.dto';
import { QueryRequisitionsDto } from './dto/query-requisitions.dto';
import { RejectRequisitionDto } from './dto/reject-requisition.dto';
import { RequisitionsService } from './requisitions.service';

@Controller('requisitions')
export class RequisitionsController {
  constructor(private readonly requisitionsService: RequisitionsService) {}

  @Get()
  @Roles(...BACK_OFFICE)
  findAll(
    @Query() query: QueryRequisitionsDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requisitionsService.findAll(query, user);
  }

  @Get(':id')
  @Roles(...BACK_OFFICE)
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requisitionsService.findOne(id, user);
  }

  @Post()
  // ADMIN được lập thay cửa hàng (bắt buộc gửi storeId) và override kho;
  // cửa hàng vẫn chỉ lập được cho chính mình.
  @Roles(Role.STORE_MANAGER, Role.ADMIN)
  create(
    @Body() dto: CreateRequisitionDto,
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.requisitionsService.create(dto, user, idempotencyKey);
  }

  @Patch(':id/approve')
  @Roles(Role.ADMIN, Role.WAREHOUSE_MANAGER)
  approve(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ApproveRequisitionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requisitionsService.approve(id, dto, user);
  }

  @Patch(':id/reject')
  @Roles(Role.ADMIN, Role.WAREHOUSE_MANAGER)
  reject(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectRequisitionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requisitionsService.reject(id, dto, user);
  }

  @Patch(':id/cancel')
  @Roles(Role.ADMIN, Role.STORE_MANAGER)
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requisitionsService.cancel(id, user);
  }
}
