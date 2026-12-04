/**
 * Điểm khởi động ứng dụng NestJS.
 *
 * Cấu hình tiền tố /api, CORS kèm cookie, cookie-parser, phục vụ tĩnh thư mục
 * public (index là login.html), ValidationPipe loại bỏ trường lạ, filter lỗi
 * thống nhất và interceptor bọc response.
 */

import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory, Reflector } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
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

  app.setGlobalPrefix('api');
  app.enableCors({ origin: true, credentials: true });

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

  const config = app.get(ConfigService);
  const port = config.get<number>('port') ?? 3000;

  await app.listen(port);
  logger.log(`API đang chạy tại http://localhost:${port}/api`, 'Bootstrap');
  logger.log(`Giao diện tại http://localhost:${port}/login`, 'Bootstrap');
}

bootstrap();
