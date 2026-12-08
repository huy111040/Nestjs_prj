/**
 * Khai báo và kiểm tra các biến môi trường bắt buộc khi ứng dụng khởi động.
 *
 * DB_HOST, DB_USERNAME, DB_NAME, JWT_SECRET, JWT_REFRESH_SECRET là bắt buộc;
 * thiếu hoặc sai kiểu thì ứng dụng dừng ngay kèm danh sách lỗi cấu hình.
 */

import { plainToInstance } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, validateSync } from 'class-validator';

class EnvironmentVariables {
  @IsOptional()
  @IsInt()
  PORT?: number;

  @IsString()
  @IsNotEmpty()
  DB_HOST: string;

  @IsOptional()
  @IsInt()
  DB_PORT?: number;

  @IsString()
  @IsNotEmpty()
  DB_USERNAME: string;

  @IsString()
  DB_PASSWORD: string;

  @IsString()
  @IsNotEmpty()
  DB_NAME: string;

  @IsString()
  @IsNotEmpty()
  JWT_SECRET: string;

  @IsString()
  @IsNotEmpty()
  JWT_REFRESH_SECRET: string;

  @IsOptional()
  @IsString()
  JWT_EXPIRES_IN?: string;

  @IsOptional()
  @IsString()
  JWT_REFRESH_EXPIRES_IN?: string;

  /** Danh sách origin được phép gọi API, tách bằng dấu phẩy. */
  @IsOptional()
  @IsString()
  CORS_ORIGINS?: string;

  @IsOptional()
  @IsInt()
  THROTTLE_TTL?: number;

  @IsOptional()
  @IsInt()
  THROTTLE_LIMIT?: number;
}

export function validateEnv(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });

  if (errors.length > 0) {
    throw new Error(`Cấu hình .env không hợp lệ:\n${errors.toString()}`);
  }

  return validated;
}
