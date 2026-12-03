/**
 * Endpoint phiếu trả hàng: cửa hàng tạo và huỷ, kho xem, duyệt, từ chối và xác
 * nhận đã nhận hàng trả.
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
import { ConfirmReturnDto } from './dto/confirm-return.dto';
import { CreateReturnDto } from './dto/create-return.dto';
import { QueryReturnsDto } from './dto/query-returns.dto';
import { RejectReturnDto } from './dto/reject-return.dto';
import { ReturnsService } from './returns.service';

@Controller('returns')
export class ReturnsController {
  constructor(private readonly returnsService: ReturnsService) {}

  @Get()
  @Roles(...BACK_OFFICE)
  findAll(@Query() query: QueryReturnsDto, @CurrentUser() user: AuthUser) {
    return this.returnsService.findAll(query, user);
  }

  @Get(':id')
  @Roles(...BACK_OFFICE)
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.returnsService.findOne(id, user);
  }

  @Post()
  @Roles(Role.STORE_MANAGER)
  create(
    @Body() dto: CreateReturnDto,
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.returnsService.create(dto, user, idempotencyKey);
  }

  @Patch(':id/approve')
  @Roles(Role.ADMIN, Role.WAREHOUSE_MANAGER)
  approve(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.returnsService.approve(id, user);
  }

  @Patch(':id/reject')
  @Roles(Role.ADMIN, Role.WAREHOUSE_MANAGER)
  reject(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectReturnDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.returnsService.reject(id, dto, user);
  }

  @Patch(':id/confirm')
  @Roles(Role.ADMIN, Role.WAREHOUSE_MANAGER)
  confirm(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ConfirmReturnDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.returnsService.confirm(id, dto, user);
  }

  @Patch(':id/cancel')
  @Roles(Role.ADMIN, Role.STORE_MANAGER)
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.returnsService.cancel(id, user);
  }
}
