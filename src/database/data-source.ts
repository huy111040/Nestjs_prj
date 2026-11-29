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
  synchronize: true,
  charset: 'utf8mb4',
  timezone: '+07:00',
});
