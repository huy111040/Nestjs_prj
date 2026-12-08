/**
 * Module gốc của ứng dụng ERP.
 *
 * Nạp cấu hình và kiểm tra .env, kết nối MySQL qua TypeORM, đăng ký Winston,
 * gắn các module nghiệp vụ (kể cả /api/health), đăng ký JwtAuthGuard +
 * RolesGuard làm guard toàn cục và áp LoggerMiddleware cho mọi route.
 */

import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WinstonModule } from 'nest-winston';
import configuration from './config/configuration';
import { validateEnv } from './config/env.validation';
import { entities } from './entities';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { winstonConfig } from './logger/winston.logger';
import { LoggerMiddleware } from './middleware/logger.middleware';
import { AuthModule } from './modules/auth/auth.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { DeliveriesModule } from './modules/deliveries/deliveries.module';
import { EventsModule } from './modules/events/events.module';
import { HealthModule } from './modules/health/health.module';
import { InventoriesModule } from './modules/inventories/inventories.module';
import { LocationsModule } from './modules/locations/locations.module';
import { ProductsModule } from './modules/products/products.module';
import { RequisitionsModule } from './modules/requisitions/requisitions.module';
import { ReturnsModule } from './modules/returns/returns.module';
import { SalesModule } from './modules/sales/sales.module';
import { StockImportsModule } from './modules/stock-imports/stock-imports.module';
import { UnitsModule } from './modules/units/units.module';
import { UsersModule } from './modules/users/users.module';
import { WarehouseRulesModule } from './modules/warehouse-rules/warehouse-rules.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate: validateEnv,
      envFilePath: '.env',
    }),
    WinstonModule.forRoot(winstonConfig),
    /**
     * Giới hạn tần suất request toàn cục (chống brute-force/DoS).
     * Route login/refresh đặt mức riêng chặt hơn trong AuthController.
     */
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: config.get<number>('throttle.ttl', 60),
          limit: config.get<number>('throttle.limit', 100),
        },
      ],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql' as const,
        host: config.get<string>('database.host'),
        port: config.get<number>('database.port'),
        username: config.get<string>('database.username'),
        password: config.get<string>('database.password'),
        database: config.get<string>('database.name'),
        entities,
        /** Cấu trúc DB quản lý bằng migration (npm run migration:run), không sync lúc boot. */
        synchronize: false,
        logging: false,
        charset: 'utf8mb4',
        timezone: '+07:00',
      }),
    }),
    AuthModule,
    UsersModule,
    LocationsModule,
    CategoriesModule,
    UnitsModule,
    ProductsModule,
    InventoriesModule,
    StockImportsModule,
    RequisitionsModule,
    DeliveriesModule,
    ReturnsModule,
    SalesModule,
    DashboardModule,
    WarehouseRulesModule,
    EventsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes({ path: '{*path}', method: RequestMethod.ALL });
  }
}
