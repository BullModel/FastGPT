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
    id: '20261215_0100_infra_locks',
    datasource: 'main',
    description:
      'Create buffer_tts, system_timer_locks, system_count_limits, tmp_datas, images tables (PR OB-1)',
    up: [
      `CREATE TABLE IF NOT EXISTS \`buffer_tts\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`buffer_id\` VARCHAR(512) NOT NULL,
  \`text\` MEDIUMTEXT NOT NULL,
  \`text_hash\` CHAR(64) GENERATED ALWAYS AS (SHA2(\`text\`, 256)) STORED,
  \`buffer\` LONGBLOB NOT NULL,
  \`create_time\` DATETIME(3) NULL,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_buffer_tts_key_create_time\` (\`buffer_id\`, \`text_hash\`, \`create_time\`, \`_id\`),
  KEY \`fg_buffer_tts_create_time\` (\`create_time\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`system_timer_locks\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`timer_id\` VARCHAR(512) NOT NULL,
  \`expired_time\` DATETIME(3) NULL,
  \`owner_token\` VARCHAR(128) NULL,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_timer_locks_timer_id\` (\`timer_id\`),
  KEY \`fg_timer_locks_expired_time\` (\`expired_time\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`system_count_limits\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`type\` VARCHAR(128) NOT NULL,
  \`key\` VARCHAR(384) NOT NULL,
  \`count\` DOUBLE NULL,
  \`create_time\` DATETIME(3) NULL,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_count_limits_type_key\` (\`type\`, \`key\`),
  KEY \`fg_count_limits_key\` (\`key\`, \`type\`, \`_id\`),
  KEY \`fg_count_limits_create_time\` (\`create_time\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`tmp_datas\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`data_id\` VARCHAR(512) NOT NULL,
  \`team_id\` VARCHAR(128) NULL,
  \`tmb_id\` VARCHAR(128) NULL,
  \`data\` JSON NULL,
  \`expire_at\` DATETIME(3) NULL,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_tmp_datas_data_id\` (\`data_id\`),
  KEY \`fg_tmp_datas_expire_at\` (\`expire_at\`),
  KEY \`fg_tmp_datas_team_id\` (\`team_id\`),
  KEY \`fg_tmp_datas_tmb_id\` (\`tmb_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`images\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`related_id\` VARCHAR(512) NULL,
  \`create_time\` DATETIME(3) NULL,
  \`expired_time\` DATETIME(3) NULL,
  \`binary\` LONGBLOB NULL,
  \`metadata\` JSON NULL,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_images_expired_time\` (\`expired_time\`),
  KEY \`fg_images_team_related\` (\`team_id\`, \`related_id\`),
  KEY \`fg_images_create_time\` (\`create_time\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`
    ]
  }
];
