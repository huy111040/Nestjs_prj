import { BadRequestException, ConflictException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { IdempotencyRequest } from '../../entities/idempotency-request.entity';

interface CreateRequest {
  scope: string;
  actorId: number;
  key?: string;
  payload: unknown;
}

export async function createIdempotently(
  dataSource: DataSource,
  request: CreateRequest,
  create: (manager: EntityManager) => Promise<{ id: number }>,
) {
  const key = request.key?.trim();
  if (request.key !== undefined && (!key || key.length > 255)) {
    throw new BadRequestException('Idempotency-Key phải có từ 1 đến 255 ký tự');
  }

  return dataSource.transaction('READ COMMITTED', async (manager) => {
    if (!key) return (await create(manager)).id;

    const claimId = hash(JSON.stringify([request.scope, request.actorId, key]));
    const fingerprint = hash(JSON.stringify(sortObjectKeys(request.payload)));
    // The unique key makes concurrent requests wait until the original
    // creation commits or rolls back.
    await manager
      .createQueryBuilder()
      .insert()
      .into(IdempotencyRequest)
      .values({ claimId, fingerprint, resourceId: null })
      .orUpdate(['claimId'], ['claimId'])
      .execute();

    const claim = await manager.findOneOrFail(IdempotencyRequest, {
      where: { claimId },
      lock: { mode: 'pessimistic_write' },
    });
    if (claim.fingerprint !== fingerprint) {
      throw new ConflictException('Idempotency-Key đã được dùng cho dữ liệu khác');
    }
    if (claim.resourceId !== null) return claim.resourceId;

    const { id } = await create(manager);
    await manager.update(IdempotencyRequest, claimId, { resourceId: id });
    return id;
  });
}

function hash(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

function sortObjectKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortObjectKeys);
  if (!value || typeof value !== 'object') return value;

  return Object.fromEntries(
    Object.entries(value)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => [key, sortObjectKeys(item)]),
  );
}
