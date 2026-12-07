import { INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { config } from 'dotenv';
import { randomBytes } from 'node:crypto';
import { Connection, createConnection } from 'mysql2/promise';
import request from 'supertest';
import { entities } from '../src/entities';
import { JwtAuthGuard } from '../src/guards/jwt-auth.guard';
import { RolesGuard } from '../src/guards/roles.guard';
import { TransformInterceptor } from '../src/interceptors/transform.interceptor';
import { HealthModule } from '../src/modules/health/health.module';

config();
jest.setTimeout(30000);

describe('Health check (HTTP + MySQL)', () => {
  const database = `erp_health_test_${randomBytes(8).toString('hex')}`;
  const dbOptions = {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USERNAME ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
  };
  let connection: Connection;
  let app: INestApplication;

  beforeAll(async () => {
    connection = await createConnection(dbOptions);
    await connection.query('CREATE DATABASE ?? CHARACTER SET utf8mb4', [database]);

    const module = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'mysql',
          ...dbOptions,
          username: dbOptions.user,
          database,
          entities,
          synchronize: false,
          retryAttempts: 1,
        }),
        HealthModule,
      ],
      providers: [RolesGuard, JwtAuthGuard],
    }).compile();

    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    const reflector = module.get(Reflector);
    app.useGlobalGuards(
      new JwtAuthGuard(reflector),
      new RolesGuard(reflector),
    );
    app.useGlobalInterceptors(new TransformInterceptor(reflector));
    await app.init();
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      if (connection) {
        try {
          await connection.query('DROP DATABASE IF EXISTS ??', [database]);
        } finally {
          await connection.end();
        }
      }
    }
  });

  it('is public, skips the response wrapper and reports database up', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);

    expect(res.body).toMatchObject({ status: 'ok', database: 'up' });
    expect(typeof res.body.uptime).toBe('number');
    expect(typeof res.body.timestamp).toBe('string');
    expect(res.body.data).toBeUndefined();
    expect(res.body.success).toBeUndefined();
  });
});
