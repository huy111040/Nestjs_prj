/**
 * Điểm khởi động ứng dụng NestJS.
 *
 * Cấu hình tiền tố /api, helmet (bảo mật header), CORS allowlist theo env,
 * cookie-parser, giới hạn kích thước body JSON, phục vụ tĩnh thư mục
 * public (index là login.html), ValidationPipe loại bỏ trường lạ, filter lỗi
 * thống nhất và interceptor bọc response.
 */

import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory, Reflector } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { json } from 'express';
import { join } from 'path';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './exceptions/http-exception.filter';
import { TransformInterceptor } from './interceptors/transform.interceptor';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  const logger = app.get(WINSTON_MODULE_NEST_PROVIDER);
  app.useLogger(logger);

  const config = app.get(ConfigService);

  /**
   * Helmet: đặt các header bảo mật (X-Content-Type-Options, X-Frame-Options,
   * HSTS…). Tắt CSP vì các trang tĩnh trong public/ dùng CSS nội tuyến và
   * script từ CDN; các bảo vệ còn lại vẫn giữ nguyên.
   */
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.setGlobalPrefix('api');

  /**
   * CORS allowlist: chỉ chấp nhận các origin khai báo trong CORS_ORIGINS
   * (mặc định là chính server để frontend cùng origin hoạt động).
   */
  const corsOrigins = config.get<string[]>('corsOrigins') ?? [];
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      // Cho phép same-origin (thiếu header Origin: curl, static assets...)
      if (!origin || corsOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Origin không được phép bởi CORS'), false);
      }
    },
    credentials: true,
  });

  /** Giới hạn body JSON ~1MB để giảm rủi ro payload lớn. */
  app.use(json({ limit: '1mb' }));

  app.use(cookieParser());

  app.useStaticAssets(join(__dirname, '..', 'public'), {
    index: 'login.html',
    extensions: ['html'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new TransformInterceptor(app.get(Reflector)));

  const port = config.get<number>('port') ?? 3000;

  await app.listen(port);
  logger.log(`API đang chạy tại http://localhost:${port}/api`, 'Bootstrap');
  logger.log(`Giao diện tại http://localhost:${port}/login`, 'Bootstrap');
}

bootstrap();
