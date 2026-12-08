/**
 * DataSource TypeORM dùng cho các script chạy ngoài Nest (seed dữ liệu).
 *
 * Dùng chung danh sách entity và thông số kết nối MySQL với app.module.
 */

import 'reflect-metadata';
import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { entities } from '../entities';

config();

export const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  username: process.env.DB_USERNAME ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'erp_taphoa',
  entities,
  /**
   * Tắt synchronize: cấu trúc DB được quản lý bằng migration.
   * Chạy migration: npm run migration:run (xem package.json).
   */
  synchronize: false,
  migrations: [__dirname + '/migrations/*.{ts,js}'],
  migrationsTableName: 'migrations',
  charset: 'utf8mb4',
  timezone: '+07:00',
});
