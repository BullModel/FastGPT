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
    id: '20261215_1500_identity_team_core',
    datasource: 'main',
    description: 'Create users, teams, team_members, and user_external_accounts tables (PR OB-15)',
    up: [
      `CREATE TABLE IF NOT EXISTS \`users\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`status\` VARCHAR(32) NULL,
  \`username\` VARCHAR(255) NOT NULL,
  \`password\` VARCHAR(255) NULL,
  \`password_update_time\` DATETIME(3) NULL,
  \`create_time\` DATETIME(3) NULL,
  \`openai_account\` JSON NULL,
  \`timezone\` VARCHAR(64) NULL,
  \`language\` VARCHAR(32) NULL,
  \`last_login_tmb_id\` VARCHAR(24) NULL,
  \`fastgpt_sem\` JSON NULL,
  \`phone_prefix\` INT NULL,
  \`contact\` VARCHAR(255) NULL,
  \`contact_is_null\` TINYINT(1) NOT NULL DEFAULT 0,
  \`tags\` JSON NULL,
  \`meta\` JSON NULL,
  \`wecom_license_activated\` TINYINT(1) NULL,
  \`avatar\` VARCHAR(1024) NULL,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_users_username\` (\`username\`),
  KEY \`fg_users_status_id\` (\`status\`, \`_id\`),
  KEY \`fg_users_create_time\` (\`create_time\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`teams\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`name\` VARCHAR(255) NULL,
  \`owner_id\` VARCHAR(24) NULL,
  \`avatar\` VARCHAR(1024) NULL,
  \`create_time\` DATETIME(3) NULL,
  \`balance\` DOUBLE NULL,
  \`last_export_dataset_time\` DATETIME(3) NULL,
  \`last_website_sync_time\` DATETIME(3) NULL,
  \`openai_account\` JSON NULL,
  \`external_workflow_variables\` JSON NULL,
  \`notification_account\` VARCHAR(255) NULL,
  \`notification_account_is_null\` TINYINT(1) NOT NULL DEFAULT 0,
  \`meta\` JSON NULL,
  \`wecom_corp_id\` VARCHAR(128) NULL,
  \`wecom_permanent_code\` VARCHAR(512) NULL,
  \`wecom_license_capacity\` BIGINT NULL,
  \`wecom_license_pending_capacity\` BIGINT NULL,
  \`delete_time\` DATETIME(3) NULL,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_teams_wecom_corp_id\` (\`wecom_corp_id\`),
  KEY \`fg_teams_name\` (\`name\`),
  KEY \`fg_teams_owner_create_id\` (\`owner_id\`, \`create_time\`, \`_id\`),
  KEY \`fg_teams_create_id\` (\`create_time\`, \`_id\`),
  KEY \`fg_teams_delete_time_id\` (\`delete_time\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`team_members\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`user_id\` VARCHAR(24) NOT NULL,
  \`avatar\` VARCHAR(1024) NULL,
  \`name\` VARCHAR(255) NULL,
  \`name_sort_key\` VARCHAR(512) NULL,
  \`is_set_member_name\` TINYINT(1) NULL,
  \`status\` VARCHAR(32) NULL,
  \`forbidden_before_pending_leave\` TINYINT(1) NULL,
  \`create_time\` DATETIME(3) NULL,
  \`update_time\` DATETIME(3) NULL,
  \`last_switch_time\` DATETIME(3) NULL,
  \`role\` VARCHAR(32) NULL,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_tmb_user_team\` (\`user_id\`, \`team_id\`),
  KEY \`fg_tmb_team_status_sort\` (\`team_id\`, \`status\`, \`name_sort_key\`, \`_id\`),
  KEY \`fg_tmb_team_role\` (\`team_id\`, \`role\`),
  KEY \`fg_tmb_user_status_switch\` (\`user_id\`, \`status\`, \`last_switch_time\`, \`team_id\`),
  KEY \`fg_tmb_user_status_create\` (\`user_id\`, \`status\`, \`create_time\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`user_external_accounts\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`user_id\` VARCHAR(24) NOT NULL,
  \`type\` VARCHAR(64) NOT NULL,
  \`external_id\` VARCHAR(255) NOT NULL,
  \`raw_username\` VARCHAR(255) NULL,
  \`bound_at\` DATETIME(3) NOT NULL,
  \`last_login_at\` DATETIME(3) NULL,
  \`update_time\` DATETIME(3) NOT NULL,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_user_acct_identity_uq\` (\`type\`, \`external_id\`),
  KEY \`fg_user_acct_user_type_idx\` (\`user_id\`, \`type\`),
  KEY \`fg_user_acct_type_user_idx\` (\`type\`, \`user_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`
    ]
  }
];
