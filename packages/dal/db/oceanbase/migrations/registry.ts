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
    id: '20261215_1200_usage_coupon_sub',
    datasource: 'main',
    description:
      'Create usage_items, usages, usage_tasks, team_discount_coupons, team_sub_coupons, and team_subscriptions tables (PR OB-12)',
    up: [
      `CREATE TABLE IF NOT EXISTS \`usage_items\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`usage_id\` VARCHAR(24) NOT NULL,
  \`name\` TEXT NULL,
  \`amount\` DOUBLE NULL,
  \`item_type\` INT NULL,
  \`time\` DATETIME(3) NULL,
  \`input_tokens\` BIGINT NULL,
  \`output_tokens\` BIGINT NULL,
  \`total_tokens\` BIGINT NULL,
  \`cache_read_tokens\` BIGINT NULL,
  \`cache_creation_tokens\` BIGINT NULL,
  \`chars_length\` BIGINT NULL,
  \`duration\` DOUBLE NULL,
  \`pages\` BIGINT NULL,
  \`count\` BIGINT NULL,
  \`model_id\` VARCHAR(255) NULL,
  \`model\` VARCHAR(255) NULL,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_usage_items_usage_id\` (\`usage_id\`, \`_id\`),
  KEY \`fg_usage_items_time_id\` (\`time\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`usages\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`tmb_id\` VARCHAR(24) NOT NULL,
  \`source\` VARCHAR(64) NULL,
  \`app_name\` VARCHAR(512) NULL,
  \`total_points\` DOUBLE NULL,
  \`time\` DATETIME(3) NOT NULL,
  \`created_at\` DATETIME(3) NULL,
  \`app_id\` VARCHAR(24) NULL,
  \`skill_id\` VARCHAR(24) NULL,
  \`dataset_id\` VARCHAR(24) NULL,
  \`training_collection_id\` VARCHAR(24) NULL,
  \`list_json\` JSON NULL,
  \`version\` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_usages_team_tmb_src_time\` (\`team_id\`, \`tmb_id\`, \`source\`, \`time\`, \`_id\`),
  KEY \`fg_usages_team_time_id\` (\`team_id\`, \`time\`, \`_id\`),
  KEY \`fg_usages_time_id\` (\`time\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`usage_tasks\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(64) NOT NULL,
  \`created_at\` DATETIME(3) NOT NULL,
  \`payload_hash\` VARCHAR(128) NOT NULL,
  \`status\` VARCHAR(32) NOT NULL,
  \`payload_json\` JSON NULL,
  \`usage_id\` VARCHAR(64) NULL,
  \`settled_at\` DATETIME(3) NULL,
  \`expires_at\` DATETIME(3) NULL,
  \`blocked_at\` DATETIME(3) NULL,
  \`reason\` TEXT NULL,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_usage_task_team_status_ctime\` (\`team_id\`, \`status\`, \`created_at\`, \`_id\`),
  KEY \`fg_usage_task_status_team\` (\`status\`, \`team_id\`),
  KEY \`fg_usage_task_expiry\` (\`expires_at\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`team_discount_coupons\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`type\` VARCHAR(64) NOT NULL,
  \`start_time\` DATETIME(3) NULL,
  \`expired_time\` DATETIME(3) NULL,
  \`used_at\` DATETIME(3) NULL,
  \`create_time\` DATETIME(3) NULL,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_tdc_team_create_id\` (\`team_id\`, \`create_time\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`team_sub_coupons\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`coupon_key\` VARCHAR(255) NOT NULL,
  \`type\` VARCHAR(64) NULL,
  \`price\` DOUBLE NULL,
  \`paid_amount\` DOUBLE NULL,
  \`transaction_id\` VARCHAR(128) NULL,
  \`description\` TEXT NULL,
  \`subscriptions_json\` JSON NOT NULL,
  \`created_at\` DATETIME(3) NULL,
  \`redeemed_at\` DATETIME(3) NULL,
  \`redeemed_team_id\` VARCHAR(24) NULL,
  \`expired_at\` DATETIME(3) NULL,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_tsc_key\` (\`coupon_key\`),
  KEY \`fg_tsc_redeemed_expired_id\` (\`redeemed_at\`, \`expired_at\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`team_subscriptions\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`type\` VARCHAR(32) NOT NULL,
  \`start_time\` DATETIME(3) NULL,
  \`expired_time\` DATETIME(3) NULL,
  \`current_mode\` VARCHAR(32) NULL,
  \`next_mode\` VARCHAR(32) NULL,
  \`current_sub_level\` VARCHAR(64) NULL,
  \`next_sub_level\` VARCHAR(64) NULL,
  \`standard_sub_level\` VARCHAR(64) NULL,
  \`max_team_member\` DOUBLE NULL,
  \`max_app\` DOUBLE NULL,
  \`max_dataset\` DOUBLE NULL,
  \`requests_per_minute\` DOUBLE NULL,
  \`chat_history_store_duration\` DOUBLE NULL,
  \`max_dataset_size\` DOUBLE NULL,
  \`website_sync_per_dataset\` DOUBLE NULL,
  \`app_registration_count\` DOUBLE NULL,
  \`audit_log_store_duration\` DOUBLE NULL,
  \`ticket_response_time\` DOUBLE NULL,
  \`custom_domain\` DOUBLE NULL,
  \`max_upload_file_size\` DOUBLE NULL,
  \`max_upload_file_count\` DOUBLE NULL,
  \`can_hide_share_brand_override\` TINYINT(1) NULL,
  \`enable_sandbox\` TINYINT(1) NULL,
  \`total_points\` DOUBLE NULL,
  \`surplus_points\` DOUBLE NULL,
  \`current_extra_dataset_size\` DOUBLE NULL,
  \`explicit_null_mask\` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_tsub_team_std_level\` (\`team_id\`, \`standard_sub_level\`),
  KEY \`fg_tsub_team_type_exp\` (\`team_id\`, \`type\`, \`expired_time\`, \`_id\`),
  KEY \`fg_tsub_type_exp_lvl\` (\`type\`, \`expired_time\`, \`current_sub_level\`, \`_id\`),
  KEY \`fg_tsub_exp_lvl\` (\`expired_time\`, \`current_sub_level\`, \`team_id\`),
  KEY \`fg_tsub_start_id\` (\`start_time\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`
    ]
  }
];
