/**
 * Endpoint bán hàng: danh sách/chi tiết phiếu bán, danh mục mặt hàng còn tồn để
 * lập đơn, danh sách người bán để đối soát và huỷ phiếu kèm lý do.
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
import { ALL_STAFF, BACK_OFFICE, STORE_SIDE } from '../../common/constants/role-groups';
import { Role } from '../../common/enums/role.enum';
import { AuthUser, CurrentUser } from '../../decorators/current-user.decorator';
import { Roles } from '../../decorators/roles.decorator';
import { CancelSaleDto } from './dto/cancel-sale.dto';
import { CreateSaleDto } from './dto/create-sale.dto';
import { QuerySalesDto } from './dto/query-sales.dto';
import { QuerySellersDto } from './dto/query-sellers.dto';
import { SalesService } from './sales.service';

@Controller('sales')
export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  /**
   * Danh sách phiếu bán.
   * Nhân viên cửa hàng chỉ nhận phiếu do chính mình tạo; quản lý cửa hàng nhận
   * toàn bộ phiếu của cửa hàng được gán; quản trị viên và quản lý kho xem tất cả.
   */
  @Get()
  @Roles(...ALL_STAFF)
  findAll(@Query() query: QuerySalesDto, @CurrentUser() user: AuthUser) {
    return this.salesService.findAll(query, user);
  }

  /**
   * Danh sách sản phẩm còn tồn tại cửa hàng của người dùng, dùng đổ vào ô chọn
   * khi lập đơn bán. Chỉ trả mặt hàng có số tồn dương, kèm số tồn và các ĐVT
   * còn đủ hàng để bán, nhờ đó nhân viên không chọn được mặt hàng đã hết.
   *
   * Khai báo trước route ':id' để không bị hiểu nhầm là tham số id.
   */
  @Get('sellable-products')
  @Roles(...STORE_SIDE)
  findSellableProducts(@CurrentUser() user: AuthUser) {
    return this.salesService.findSellableProducts(user);
  }

  /**
   * Danh sách người bán thực sự có phiếu, phục vụ bộ lọc đối soát.
   * Quản trị viên và quản lý kho lọc được theo cửa hàng; quản lý cửa hàng
   * luôn nhận danh sách thuộc cửa hàng mình.
   *
   * Khai báo trước route ':id' để không bị hiểu nhầm là tham số id.
   */
  @Get('sellers')
  @Roles(...BACK_OFFICE)
  findSellers(
    @Query() query: QuerySellersDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.salesService.findSellers(query, user);
  }

  @Get(':id')
  @Roles(...ALL_STAFF)
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.salesService.findOne(id, user);
  }

  /**
   * Ghi nhận một đơn bán (một hoá đơn) tại quầy.
   * Cả quản lý cửa hàng và nhân viên bán hàng đều được tạo, nhưng cửa hàng
   * luôn lấy từ tài khoản đăng nhập chứ không nhận từ dữ liệu gửi lên.
   */
  @Post()
  @Roles(...STORE_SIDE)
  create(
    @Body() dto: CreateSaleDto,
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.salesService.create(dto, user, idempotencyKey);
  }

  /**
   * Huỷ phiếu bán và hoàn tồn kho.
   * Chỉ quản trị viên và quản lý cửa hàng được huỷ; nhân viên bán hàng không có
   * quyền này để tránh tự bán rồi tự huỷ làm sai lệch tồn kho và doanh thu.
   * Lý do huỷ là bắt buộc để lưu dấu vết kiểm toán.
   */
  @Patch(':id/cancel')
  @Roles(Role.ADMIN, Role.STORE_MANAGER)
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelSaleDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.salesService.cancel(id, dto, user);
  }
}
