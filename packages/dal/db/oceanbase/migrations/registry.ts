import type { OceanBaseDdlMigration } from './types';

/**
 * 开源主仓 OceanBase（4.3+ / SeekDB MySQL 兼容模式）版本化 DDL 迁移注册表。
 *
 * 不可变与兼容性红线：
 * - 已发布的迁移严禁原地修改 `up` 语句，也不得直接导入可变的 `oceanbase/table.ts` DDL 常量
 *   （必须冻结对应版本的 SQL 快照；否则后续扩列修改 `table.ts` 会立即触发已部署环境 SHA-256 `checksum_mismatch`）；
 * - Phase 1B 迁移必须严格按 `PHASE1B_OCEANBASE_MIGRATION_SLOTS` 预分配的 `id` 与 `datasource` 升序插入
 *   （`OB-1`: `20261215_0100_infra_locks` .. `OB-20`: `20261215_2000_dataset_datas_qa`），
 *   并在 `up` 中冻结与该版本 `oceanbase/table.ts` 一致的建表 SQL；
 * - 后续增量表结构变更按 `YYYYMMDD_NNNN_<slug>` 严格递增追加新版本 `ALTER` 迁移（Expand-Contract），
 *   避免破坏性删列/删表阻断旧版本二进制回滚。
 */
export const coreOceanBaseDdlMigrations: readonly OceanBaseDdlMigration[] = [
  {
    id: '20261208_0001_app_registrations',
    datasource: 'main',
    description: 'Create app_registrations table (Pilot 0)',
    up: [
      `CREATE TABLE IF NOT EXISTS \`app_registrations\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`tmb_id\` VARCHAR(24) NOT NULL,
  \`app_id\` VARCHAR(24) NULL,
  \`created_at\` DATETIME(3) NULL,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_app_reg_team\` (\`team_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`
    ]
  },
  {
    id: '20261215_1400_resource_permissions',
    datasource: 'main',
    description: 'Create resource_permissions table (PR OB-14)',
    up: [
      `CREATE TABLE IF NOT EXISTS \`resource_permissions\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`resource_type\` VARCHAR(32) NOT NULL,
  \`resource_id\` VARCHAR(128) NOT NULL DEFAULT '',
  \`resource_name\` VARCHAR(255) NOT NULL DEFAULT '',
  \`collaborator_type\` VARCHAR(16) NOT NULL,
  \`collaborator_id\` VARCHAR(24) NOT NULL,
  \`permission\` BIGINT NOT NULL,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_rp_uniq_res_clb\` (\`team_id\`, \`resource_type\`, \`resource_id\`, \`collaborator_type\`, \`collaborator_id\`, \`resource_name\`),
  KEY \`fg_rp_team_clb_type_id\` (\`team_id\`, \`collaborator_type\`, \`collaborator_id\`, \`resource_type\`, \`_id\`, \`resource_id\`),
  KEY \`fg_rp_clb_type_res_team\` (\`collaborator_type\`, \`collaborator_id\`, \`resource_type\`, \`resource_id\`, \`team_id\`),
  KEY \`fg_rp_type_res\` (\`resource_type\`, \`resource_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`
    ]
  }
];
