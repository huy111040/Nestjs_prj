/**
 * Ánh xạ biến môi trường trong .env thành cấu hình có cấu trúc cho ConfigService.
 *
 * Gồm cổng chạy server, thông số kết nối MySQL và khoá/hạn của access token,
 * refresh token. Các giá trị đều có mặc định để chạy được ở môi trường phát triển.
 */

export default () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  database: {
    host: process.env.DB_HOST ?? 'localhost',
    port: parseInt(process.env.DB_PORT ?? '3306', 10),
    username: process.env.DB_USERNAME ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    name: process.env.DB_NAME ?? 'erp_taphoa',
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? 'dev_access_secret',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev_refresh_secret',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  },
  /**
   * Danh sách origin được phép gọi API (CORS allowlist), tách bằng dấu phẩy.
   * Frontend được phục vụ cùng origin nên mặc định chỉ cần chính nó.
   */
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  /** Giới hạn tần suất yêu cầu chung (số request / ttl giây). */
  throttle: {
    ttl: parseInt(process.env.THROTTLE_TTL ?? '60', 10),
    limit: parseInt(process.env.THROTTLE_LIMIT ?? '100', 10),
  },
});
