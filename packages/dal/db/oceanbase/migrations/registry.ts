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
    id: '20261215_0600_openapi_mcp_chat_pref',
    datasource: 'main',
    description:
      'Create openapi_tags, openapis, openapi_key_tags, mcp_keys, mcp_key_apps, chat_settings, chat_setting_quick_apps, chat_favourite_apps, and chat_favourite_app_tags tables',
    up: [
      `CREATE TABLE IF NOT EXISTS \`openapi_tags\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`tmb_id\` VARCHAR(24) NOT NULL,
  \`name\` VARCHAR(255) NOT NULL,
  \`normalized_name\` VARCHAR(512) NOT NULL,
  \`type\` VARCHAR(64) NOT NULL,
  \`order\` DOUBLE NULL DEFAULT 100,
  \`sort_order\` DOUBLE GENERATED ALWAYS AS (COALESCE(\`order\`, 100)) STORED,
  \`create_time\` DATETIME(3) NULL,
  \`update_time\` DATETIME(3) NULL,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_oat_member_norm\` (\`team_id\`, \`tmb_id\`, \`normalized_name\`),
  KEY \`fg_oat_member_order\` (\`team_id\`, \`tmb_id\`, \`sort_order\`, \`create_time\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`openapis\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`tmb_id\` VARCHAR(24) NOT NULL,
  \`api_key\` VARCHAR(512) NOT NULL,
  \`type\` VARCHAR(32) NULL DEFAULT 'personal',
  \`create_time\` DATETIME(3) NULL,
  \`last_used_time\` DATETIME(3) NULL,
  \`app_id\` VARCHAR(64) NULL,
  \`app_name\` TEXT NULL,
  \`auth_proxy\` TINYINT(1) NULL DEFAULT 0,
  \`disabled\` TINYINT(1) NULL DEFAULT 0,
  \`name\` VARCHAR(255) NULL DEFAULT 'Api Key',
  \`usage_points\` DOUBLE NULL DEFAULT 0,
  \`limit_config\` JSON NULL,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_oapi_team_id\` (\`team_id\`, \`_id\`),
  KEY \`fg_oapi_api_key\` (\`api_key\`),
  KEY \`fg_oapi_team_tmb_id\` (\`team_id\`, \`tmb_id\`, \`_id\`),
  KEY \`fg_oapi_team_type_app\` (\`team_id\`, \`type\`, \`app_id\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`openapi_key_tags\` (
  \`key_id\` VARCHAR(24) NOT NULL,
  \`tag_id\` VARCHAR(24) NOT NULL,
  \`seq\` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (\`key_id\`, \`tag_id\`),
  KEY \`fg_okt_key_seq\` (\`key_id\`, \`seq\`),
  KEY \`fg_okt_tag_key\` (\`tag_id\`, \`key_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`mcp_keys\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`name\` VARCHAR(255) NOT NULL,
  \`key\` VARCHAR(512) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`tmb_id\` VARCHAR(24) NOT NULL,
  \`auth_proxy\` TINYINT(1) NULL DEFAULT 0,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_mcp_keys_key\` (\`key\`),
  KEY \`fg_mcp_keys_team_tmb_id\` (\`team_id\`, \`tmb_id\`, \`_id\`),
  KEY \`fg_mcp_keys_team_id\` (\`team_id\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`mcp_key_apps\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`mcp_key_id\` VARCHAR(24) NOT NULL,
  \`app_id\` VARCHAR(24) NOT NULL,
  \`seq\` INT NOT NULL DEFAULT 0,
  \`app_name\` VARCHAR(255) NULL,
  \`tool_name\` VARCHAR(255) NULL,
  \`description\` TEXT NULL,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_mka_key_seq\` (\`mcp_key_id\`, \`seq\`),
  KEY \`fg_mka_app_key\` (\`app_id\`, \`mcp_key_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`chat_settings\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`app_id\` VARCHAR(24) NOT NULL,
  \`enable_home\` TINYINT(1) NULL DEFAULT 1,
  \`slogan\` TEXT NULL,
  \`dialog_tips\` TEXT NULL,
  \`selected_tools\` JSON NULL,
  \`home_tab_title\` TEXT NULL,
  \`wide_logo_url\` TEXT NULL,
  \`square_logo_url\` TEXT NULL,
  \`favourite_tags\` JSON NULL,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_cs_team_app\` (\`team_id\`, \`app_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`chat_setting_quick_apps\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`setting_id\` VARCHAR(24) NOT NULL,
  \`app_id\` VARCHAR(24) NOT NULL,
  \`seq\` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_csqa_setting_seq\` (\`setting_id\`, \`seq\`),
  KEY \`fg_csqa_app_setting\` (\`app_id\`, \`setting_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`chat_favourite_apps\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`app_id\` VARCHAR(24) NOT NULL,
  \`order\` DOUBLE NULL DEFAULT 10000000,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_cfa_team_app\` (\`team_id\`, \`app_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`chat_favourite_app_tags\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`favourite_app_id\` VARCHAR(24) NOT NULL,
  \`tag_id\` TEXT NOT NULL,
  \`tag_id_hash\` CHAR(64) GENERATED ALWAYS AS (SHA2(\`tag_id\`, 256)) STORED,
  \`seq\` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_cfat_fav_seq\` (\`favourite_app_id\`, \`seq\`),
  KEY \`fg_cfat_tag_hash_fav\` (\`tag_id_hash\`, \`favourite_app_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`
    ]
  },
  {
    id: '20261215_1100_eval_sandbox',
    datasource: 'main',
    description: 'Create eval_items, evals, and agent_sandbox_instances_v3 tables (OB-11)',
    up: [
      `CREATE TABLE IF NOT EXISTS \`eval_items\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`eval_id\` VARCHAR(24) NOT NULL,
  \`question\` MEDIUMTEXT NOT NULL,
  \`expected_response\` MEDIUMTEXT NOT NULL,
  \`history\` MEDIUMTEXT NULL,
  \`global_variables\` JSON NULL,
  \`response\` MEDIUMTEXT NULL,
  \`response_time\` DATETIME(3) NULL,
  \`status\` INT NULL DEFAULT 0,
  \`sort_priority\` TINYINT GENERATED ALWAYS AS (CASE WHEN \`error_message\` IS NOT NULL THEN 0 WHEN \`status\` = 1 THEN 1 WHEN \`status\` = 0 THEN 2 WHEN \`status\` = 2 THEN 3 ELSE 4 END) STORED,
  \`retry\` INT NULL DEFAULT 3,
  \`finish_time\` DATETIME(3) NULL,
  \`accuracy\` DOUBLE NULL,
  \`relevance\` DOUBLE NULL,
  \`semantic_accuracy\` DOUBLE NULL,
  \`score\` DOUBLE NULL,
  \`error_message\` MEDIUMTEXT NULL,
  \`claim_expired_at\` DATETIME(3) NULL,
  \`claim_token\` VARCHAR(128) NULL,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_eval_item_eval_sort_id\` (\`eval_id\`, \`sort_priority\`, \`_id\`),
  KEY \`fg_eval_items_eval_status_id\` (\`eval_id\`, \`status\`, \`_id\`),
  KEY \`fg_eval_items_eval_id\` (\`eval_id\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`evals\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`team_id\` VARCHAR(24) NOT NULL,
  \`tmb_id\` VARCHAR(24) NOT NULL,
  \`app_id\` VARCHAR(24) NOT NULL,
  \`usage_id\` VARCHAR(24) NOT NULL,
  \`eval_model_id\` VARCHAR(255) NULL,
  \`eval_model\` VARCHAR(255) NULL,
  \`name\` MEDIUMTEXT NOT NULL,
  \`create_time\` DATETIME(3) NOT NULL,
  \`finish_time\` DATETIME(3) NULL,
  \`score\` DOUBLE NULL,
  \`error_message\` MEDIUMTEXT NULL,
  \`dispatch_pending\` TINYINT(1) NULL,
  \`dispatch_digest\` VARCHAR(255) NULL,
  PRIMARY KEY (\`_id\`),
  KEY \`fg_evals_team_create_id\` (\`team_id\`, \`create_time\`, \`_id\`),
  KEY \`fg_evals_team_tmb_create_id\` (\`team_id\`, \`tmb_id\`, \`create_time\`, \`_id\`),
  KEY \`fg_evals_team_id\` (\`team_id\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`,
      `CREATE TABLE IF NOT EXISTS \`agent_sandbox_instances_v3\` (
  \`_id\` VARCHAR(24) NOT NULL,
  \`provider\` VARCHAR(64) NOT NULL DEFAULT 'opensandbox',
  \`instance_id\` VARCHAR(255) NULL,
  \`sandbox_id\` VARCHAR(191) NOT NULL,
  \`source_type\` VARCHAR(64) NOT NULL,
  \`source_id\` VARCHAR(191) NOT NULL,
  \`user_id\` VARCHAR(1024) NOT NULL,
  \`user_id_hash\` CHAR(64) GENERATED ALWAYS AS (SHA2(\`user_id\`, 256)) STORED NOT NULL,
  \`status\` VARCHAR(64) NOT NULL,
  \`last_active_at\` DATETIME(3) NOT NULL,
  \`created_at\` DATETIME(3) NULL,
  \`limit_json\` JSON NULL,
  \`storage_json\` JSON NULL,
  \`workspace_claim_name\` VARCHAR(255) NULL,
  \`has_extra_volume_claims\` TINYINT(1) GENERATED ALWAYS AS (CASE WHEN \`storage_json\` IS NULL THEN 0 WHEN JSON_TYPE(\`storage_json\`) = 'OBJECT' AND (JSON_EXTRACT(\`storage_json\`, '$.volumes') IS NULL OR JSON_TYPE(JSON_EXTRACT(\`storage_json\`, '$.volumes')) = 'NULL' OR (JSON_TYPE(JSON_EXTRACT(\`storage_json\`, '$.volumes')) = 'ARRAY' AND JSON_LENGTH(JSON_EXTRACT(\`storage_json\`, '$.volumes')) = 0) OR (JSON_TYPE(JSON_EXTRACT(\`storage_json\`, '$.volumes')) = 'ARRAY' AND JSON_LENGTH(JSON_EXTRACT(\`storage_json\`, '$.volumes')) = 1 AND JSON_TYPE(JSON_EXTRACT(\`storage_json\`, '$.volumes[0]')) = 'OBJECT' AND JSON_TYPE(JSON_EXTRACT(\`storage_json\`, '$.volumes[0].name')) = 'STRING' AND CAST(JSON_UNQUOTE(JSON_EXTRACT(\`storage_json\`, '$.volumes[0].name')) AS BINARY) = CAST('workspace' AS BINARY) AND (JSON_EXTRACT(\`storage_json\`, '$.volumes[0].claimName') IS NULL OR JSON_TYPE(JSON_EXTRACT(\`storage_json\`, '$.volumes[0].claimName')) = 'NULL' OR (JSON_TYPE(JSON_EXTRACT(\`storage_json\`, '$.volumes[0].claimName')) = 'STRING' AND (CAST(JSON_UNQUOTE(JSON_EXTRACT(\`storage_json\`, '$.volumes[0].claimName')) AS BINARY) = CAST('' AS BINARY) OR CAST(JSON_UNQUOTE(JSON_EXTRACT(\`storage_json\`, '$.volumes[0].claimName')) AS BINARY) = CAST(\`workspace_claim_name\` AS BINARY)))))) THEN 0 ELSE 1 END) STORED NOT NULL,
  \`team_id\` VARCHAR(128) NULL,
  \`image\` JSON NULL,
  \`version_id\` VARCHAR(128) NULL,
  \`operation_id\` VARCHAR(128) NULL,
  \`operation_type\` VARCHAR(64) NULL,
  \`operation_phase\` VARCHAR(128) NULL,
  \`operation_previous_status\` VARCHAR(64) NULL,
  \`operation_started_at\` DATETIME(3) NULL,
  \`operation_heartbeat_at\` DATETIME(3) NULL,
  \`operation_failed_at\` DATETIME(3) NULL,
  \`operation_retry_after\` DATETIME(3) NULL,
  \`operation_error\` MEDIUMTEXT NULL,
  PRIMARY KEY (\`_id\`),
  UNIQUE KEY \`fg_sb_v3_provider_sandbox\` (\`provider\`, \`sandbox_id\`),
  UNIQUE KEY \`fg_sb_v3_source_unique\` (\`source_type\`, \`source_id\`, \`user_id_hash\`),
  KEY \`fg_sb_v3_team_status\` (\`team_id\`, \`status\`),
  KEY \`fg_sb_v3_status_active\` (\`status\`, \`last_active_at\`),
  KEY \`fg_sb_v3_status_op_hb\` (\`status\`, \`operation_heartbeat_at\`),
  KEY \`fg_sb_v3_ws_claim\` (\`workspace_claim_name\`),
  KEY \`fg_sb_v3_extra_claims\` (\`has_extra_volume_claims\`),
  KEY \`fg_sb_v3_last_active\` (\`last_active_at\`, \`_id\`)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;`
    ]
  }
];
