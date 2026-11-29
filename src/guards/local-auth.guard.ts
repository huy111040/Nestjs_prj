/**
 * Guard kích hoạt Passport local strategy cho endpoint POST /auth/login.
 *
 * Việc kiểm tra username/password nằm trong LocalStrategy và AuthService.
 */

import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class LocalAuthGuard extends AuthGuard('local') {}
