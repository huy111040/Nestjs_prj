import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const dataSource = { query: jest.fn() };
  const controller = new HealthController(dataSource as any);

  beforeEach(() => {
    dataSource.query.mockReset();
  });

  it('reports ok when the database answers SELECT 1', async () => {
    dataSource.query.mockResolvedValue([{ '1': 1 }]);

    const result = await controller.check();

    expect(dataSource.query).toHaveBeenCalledWith('SELECT 1');
    expect(result).toMatchObject({
      status: 'ok',
      database: 'up',
      uptime: expect.any(Number),
      timestamp: expect.any(String),
    });
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
  });

  it('returns 503 when the database query fails', async () => {
    dataSource.query.mockRejectedValue(new Error('connection lost'));

    await expect(controller.check()).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
