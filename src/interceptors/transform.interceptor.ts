/**
 * Bọc mọi response thành công thành dạng { success, message, data }.
 *
 * Giúp frontend chỉ cần đọc một cấu trúc duy nhất; phần lỗi do
 * AllExceptionsFilter đảm nhiệm với cấu trúc riêng.
 */

import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ApiResponse<T>>
{
  intercept(
    _context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((data) => ({
        success: true,
        message: 'OK',
        data: data ?? null,
      })),
    );
  }
}
