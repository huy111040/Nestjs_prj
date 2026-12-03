import { EntityManager, EntityTarget, ObjectLiteral } from 'typeorm';
import { DocumentNumber } from '../../entities/document-number.entity';

export async function generateDocumentCode<T extends ObjectLiteral>(
  manager: EntityManager,
  entity: EntityTarget<T>,
  type: string,
) {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const prefix = `${type}${year}${month}${day}`;

  // Hold the prefix lock until the surrounding transaction saves its document.
  await manager
    .createQueryBuilder()
    .insert()
    .into(DocumentNumber)
    .values({ prefix })
    .orUpdate(['prefix'], ['prefix'])
    .execute();

  const row = await manager
    .createQueryBuilder(entity, 'document')
    .select('MAX(CAST(SUBSTRING(document.code, :suffixStart) AS UNSIGNED))', 'lastNumber')
    .where('document.code LIKE :prefix', { prefix: `${prefix}%` })
    .setParameter('suffixStart', prefix.length + 1)
    .getRawOne<{ lastNumber: string | null }>();
  const number = Number(row?.lastNumber ?? 0) + 1;
  return `${prefix}${String(number).padStart(3, '0')}`;
}
