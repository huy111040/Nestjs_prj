/**
 * Multi-warehouse (phương án B): hỗ trợ nhiều kho.
 *
 * Thêm:
 * - locations.warehouse_id  : kho phục vụ của cửa hàng (self-FK, SET NULL).
 *                             Chỉ có nghĩa với location type = STORE.
 * - requisitions.warehouse_id: kho xuất cho đề nghị (NOT NULL, RESTRICT).
 * - returns.delivery_id     : phiếu xuất gốc của phiếu trả (nullable, RESTRICT).
 *
 * Backfill dữ liệu cũ trong chính migration để hệ thống không lỗi sau upgrade:
 * - Mọi STORE gán kho active đầu tiên (KHO_TT).
 * - Mọi đề nghị lấy kho của cửa hàng mình.
 * - Mọi phiếu trả best-effort gán phiếu xuất RECEIVED/PARTIALLY_RECEIVED
 *   đầu tiên cùng cửa hàng (cột giữ nullable, không ép NOT NULL đợt này).
 */
import { MigrationInterface, QueryRunner } from 'typeorm';

export class MultiWarehouse1796726700000 implements MigrationInterface {
  name = 'MultiWarehouse1796726700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    /* ---------- locations.warehouse_id ---------- */
    await queryRunner.query(`ALTER TABLE \`locations\` ADD \`warehouse_id\` int NULL`);
    await queryRunner.query(
      `CREATE INDEX \`IDX_locations_warehouse_id\` ON \`locations\` (\`warehouse_id\`)`,
    );
    /* Backfill: mọi STORE lấy kho WAREHOUSE active đầu tiên (ưu tiên active, theo id). */
    await queryRunner.query(
      `UPDATE \`locations\`
       SET \`warehouse_id\` = (
         SELECT \`wid\` FROM (
           SELECT \`id\` AS \`wid\`
           FROM \`locations\`
           WHERE \`type\` = 'WAREHOUSE'
           ORDER BY \`isActive\` DESC, \`id\` ASC
           LIMIT 1
         ) AS \`first_wh\`
       )
       WHERE \`type\` = 'STORE' AND \`warehouse_id\` IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE \`locations\`
       ADD CONSTRAINT \`FK_locations_warehouse\`
       FOREIGN KEY (\`warehouse_id\`) REFERENCES \`locations\`(\`id\`)
       ON DELETE SET NULL`,
    );

    /* ---------- requisitions.warehouse_id ---------- */
    await queryRunner.query(
      `ALTER TABLE \`requisitions\` ADD \`warehouse_id\` int NULL`,
    );
    /* Backfill: suy từ kho phục vụ của cửa hàng đặt đề nghị. */
    await queryRunner.query(
      `UPDATE \`requisitions\` r
       JOIN \`locations\` s ON s.\`id\` = r.\`store_id\`
       SET r.\`warehouse_id\` = s.\`warehouse_id\`
       WHERE r.\`warehouse_id\` IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE \`requisitions\` MODIFY \`warehouse_id\` int NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX \`IDX_requisitions_warehouse_id\` ON \`requisitions\` (\`warehouse_id\`)`,
    );
    await queryRunner.query(
      `ALTER TABLE \`requisitions\`
       ADD CONSTRAINT \`FK_requisitions_warehouse\`
       FOREIGN KEY (\`warehouse_id\`) REFERENCES \`locations\`(\`id\`)
       ON DELETE RESTRICT`,
    );

    /* ---------- returns.delivery_id ---------- */
    await queryRunner.query(`ALTER TABLE \`returns\` ADD \`delivery_id\` int NULL`);
    await queryRunner.query(
      `CREATE INDEX \`IDX_returns_delivery_id\` ON \`returns\` (\`delivery_id\`)`,
    );
    /* Backfill best-effort: phiếu xuất RECEIVED/PARTIALLY_RECEIVED đầu tiên cùng cửa hàng. */
    await queryRunner.query(
      `UPDATE \`returns\` r
       JOIN (
         SELECT x.\`rid\`, MIN(x.\`did\`) AS \`did\`
         FROM (
           SELECT r2.\`id\` AS \`rid\`, d.\`id\` AS \`did\`
           FROM \`returns\` r2
           JOIN \`deliveries\` d
             ON d.\`store_id\` = r2.\`store_id\`
            AND d.\`status\` IN ('RECEIVED', 'PARTIALLY_RECEIVED')
           WHERE r2.\`delivery_id\` IS NULL
         ) AS x
         GROUP BY x.\`rid\`
       ) t ON t.\`rid\` = r.\`id\`
       SET r.\`delivery_id\` = t.\`did\`
       WHERE r.\`delivery_id\` IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE \`returns\`
       ADD CONSTRAINT \`FK_returns_delivery\`
       FOREIGN KEY (\`delivery_id\`) REFERENCES \`deliveries\`(\`id\`)
       ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    /* returns */
    await queryRunner.query(
      `ALTER TABLE \`returns\` DROP FOREIGN KEY \`FK_returns_delivery\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_returns_delivery_id\` ON \`returns\``,
    );
    await queryRunner.query(`ALTER TABLE \`returns\` DROP COLUMN \`delivery_id\``);

    /* requisitions */
    await queryRunner.query(
      `ALTER TABLE \`requisitions\` DROP FOREIGN KEY \`FK_requisitions_warehouse\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_requisitions_warehouse_id\` ON \`requisitions\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`requisitions\` DROP COLUMN \`warehouse_id\``,
    );

    /* locations */
    await queryRunner.query(
      `ALTER TABLE \`locations\` DROP FOREIGN KEY \`FK_locations_warehouse\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_locations_warehouse_id\` ON \`locations\``,
    );
    await queryRunner.query(`ALTER TABLE \`locations\` DROP COLUMN \`warehouse_id\``);
  }
}