/**
 * Endpoint kiểm tra sức khoẻ dịch vụ cho monitor/cân bằng tải.
 *
 * GET /api/health là public (không cần JWT) và trả về dạng raw để hệ thống
 * giám sát đọc trực tiếp: { status, database, uptime, timestamp }. Nếu không
 * truy vấn được MySQL thì trả 503 thay vì 200 để cảnh báo đúng.
 */

import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Public } from '../../decorators/public.decorator';
import { SkipTransform } from '../../decorators/skip-transform.decorator';

export interface HealthResult {
  status: 'ok';
  database: 'up';
  uptime: number;
  timestamp: string;
}

@Controller('health')
export class HealthController {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  @Get()
  @Public()
  @SkipTransform()
  async check(): Promise<HealthResult> {
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException('Cơ sở dữ liệu không sẵn sàng');
    }

    return {
      status: 'ok',
      database: 'up',
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
