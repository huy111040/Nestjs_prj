/**
 * Passport JWT strategy xác thực access token cho mọi request cần đăng nhập.
 *
 * Đọc token từ header Authorization: Bearer hoặc từ cookie httpOnly, nạp lại
 * người dùng từ DB, chặn tài khoản đã bị khoá và gắn AuthUser vào request.
 */

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ACCESS_TOKEN_COOKIE } from '../modules/auth/auth.constants';
import { JwtPayload } from '../modules/auth/interfaces/jwt-payload.interface';
import { UsersService } from '../modules/users/users.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      // Hỗ trợ cả API client dùng Bearer token và frontend dùng httpOnly cookie.
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (request: Request) =>
          (request?.cookies?.[ACCESS_TOKEN_COOKIE] as string | undefined) ??
          null,
      ]),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('jwt.secret') as string,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.usersService.findById(payload.sub);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Tài khoản không hợp lệ hoặc đã bị khoá');
    }

    return {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      locationId: user.locationId,
    };
  }
}
