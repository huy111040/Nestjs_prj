/**
 * Endpoint xác thực của hệ thống.
 *
 * POST /auth/login và POST /auth/refresh là public và set cookie httpOnly;
 * POST /auth/logout và GET /auth/profile yêu cầu đã đăng nhập.
 */

import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Request,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request as ExpressRequest, Response } from 'express';
import { ALL_STAFF } from '../../common/constants/role-groups';
import { CurrentUser } from '../../decorators/current-user.decorator';
import { Public } from '../../decorators/public.decorator';
import { Roles } from '../../decorators/roles.decorator';
import { User } from '../../entities/user.entity';
import { LocalAuthGuard } from '../../guards/local-auth.guard';
import { UsersService } from '../users/users.service';
import {
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_MAX_AGE,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_MAX_AGE,
} from './auth.constants';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  /** Endpoint công khai — giới hạn chặt để chống brute-force mật khẩu. */
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Public()
  @UseGuards(LocalAuthGuard)
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() _dto: LoginDto,
    @Request() req: { user: User },
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(req.user);
    this.setAuthCookies(res, result.accessToken, result.refreshToken);
    return result;
  }

  /** Endpoint công khai — giới hạn chặt hơn mức chung. */
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: ExpressRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken =
      dto.refreshToken ??
      (req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined);

    if (!refreshToken) {
      throw new UnauthorizedException('Thiếu refresh token');
    }

    const result = await this.authService.refresh(refreshToken);
    this.setAuthCookies(res, result.accessToken, result.refreshToken);
    return result;
  }

  @Roles(...ALL_STAFF)
  @Post('logout')
  @HttpCode(200)
  async logout(
    @CurrentUser('id') userId: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.clearAuthCookies(res);
    return this.authService.logout(userId);
  }

  @Roles(...ALL_STAFF)
  @Get('profile')
  profile(@CurrentUser('id') userId: number) {
    return this.usersService.findPublicById(userId);
  }

  /**
   * Lưu access và refresh token trong httpOnly cookie.
   * Cookie access token hỗ trợ xác thực Bearer thay thế cho frontend; refresh token
   * được đọc khi gọi /auth/refresh mà không để JavaScript trên trình duyệt đọc trực tiếp.
   */
  private setAuthCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
  ) {
    const common = {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    };

    res.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
      ...common,
      maxAge: ACCESS_TOKEN_MAX_AGE,
    });
    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
      ...common,
      maxAge: REFRESH_TOKEN_MAX_AGE,
    });
  }

  private clearAuthCookies(res: Response) {
    res.clearCookie(ACCESS_TOKEN_COOKIE, { path: '/' });
    res.clearCookie(REFRESH_TOKEN_COOKIE, { path: '/' });
  }
}
