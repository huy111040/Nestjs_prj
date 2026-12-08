/**
 * Quy tắc phục vụ kho linh động cho cửa hàng (multi-warehouse — phương án 1+2).
 *
 * Bảng `store_warehouse_rules` cho phép ADMIN định nghĩa nhiều rule có hiệu lực
 * theo thời gian/ưu tiên thay vì gán cứng `locations.warehouse_id`. Cột cũ vẫn
 * được giữ làm fallback nên migration không cần backfill; đề nghị cũ không đổi.
 */
import { MigrationInterface, QueryRunner } from 'typeorm';

export class StoreWarehouseRules1796727000000 implements MigrationInterface {
  name = 'StoreWarehouseRules1796727000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`store_warehouse_rules\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`store_id\` int NOT NULL,
        \`warehouse_id\` int NOT NULL,
        \`priority\` int NOT NULL DEFAULT 0,
        \`valid_from\` datetime NULL,
        \`valid_to\` datetime NULL,
        \`is_active\` tinyint NOT NULL DEFAULT 1,
        \`note\` varchar(255) NULL,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_store_warehouse_rules_store\` (\`store_id\`),
        INDEX \`IDX_store_warehouse_rules_active\` (\`is_active\`, \`valid_from\`, \`valid_to\`),
        CONSTRAINT \`FK_swr_store\`
          FOREIGN KEY (\`store_id\`) REFERENCES \`locations\`(\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`FK_swr_warehouse\`
          FOREIGN KEY (\`warehouse_id\`) REFERENCES \`locations\`(\`id\`) ON DELETE RESTRICT
      ) ENGINE=InnoDB`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE \`store_warehouse_rules\``);
  }
}
