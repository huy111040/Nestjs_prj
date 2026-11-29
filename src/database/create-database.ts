/**
 * Script tạo database MySQL nếu chưa tồn tại (utf8mb4), đọc thông số từ .env.
 *
 * Chạy một lần khi cài đặt dự án: npm run db:create.
 */

import { config } from 'dotenv';
import { createConnection } from 'mysql2/promise';

config();

async function main() {
  const database = process.env.DB_NAME ?? 'erp_taphoa';
  const connection = await createConnection({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USERNAME ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
  });

  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  console.log(`✅ Database "${database}" đã sẵn sàng`);
  await connection.end();
}

main().catch((error) => {
  console.error('❌ Không thể tạo database:', error.message);
  process.exitCode = 1;
});
