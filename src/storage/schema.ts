import { migrationRunner } from '@forge/sql';

/** Idempotent DDL, applied per installation by the scheduled Forge trigger. */
export async function migrateSchema(): Promise<string[]> {
  return migrationRunner
    .enqueue('v001_facilities', `CREATE TABLE IF NOT EXISTS facilities (
      id VARCHAR(80) NOT NULL PRIMARY KEY,
      name VARCHAR(160) NOT NULL,
      currency VARCHAR(3) NOT NULL,
      config_json TEXT NOT NULL,
      revision INT NOT NULL,
      updated_at VARCHAR(40) NOT NULL
    )`)
    .enqueue('v002_incidents', `CREATE TABLE IF NOT EXISTS incidents (
      id VARCHAR(80) NOT NULL PRIMARY KEY,
      facility_id VARCHAR(80) NOT NULL,
      reported_by VARCHAR(160) NOT NULL,
      reported_at VARCHAR(40) NOT NULL,
      snapshot_json TEXT NOT NULL,
      status VARCHAR(20) NOT NULL
    )`)
    .enqueue('v003_plans', `CREATE TABLE IF NOT EXISTS recovery_plans (
      id VARCHAR(80) NOT NULL PRIMARY KEY,
      incident_id VARCHAR(80) NOT NULL,
      strategy VARCHAR(20) NOT NULL,
      input_hash VARCHAR(64) NOT NULL,
      result_json TEXT NOT NULL,
      state VARCHAR(20) NOT NULL,
      approved_by VARCHAR(160),
      approved_at VARCHAR(40)
    )`)
    .enqueue('v004_audit', `CREATE TABLE IF NOT EXISTS audit_events (
      id VARCHAR(80) NOT NULL PRIMARY KEY,
      incident_id VARCHAR(80) NOT NULL,
      actor_id VARCHAR(160) NOT NULL,
      action VARCHAR(40) NOT NULL,
      at_time VARCHAR(40) NOT NULL,
      detail_json TEXT NOT NULL
    )`)
    .enqueue('v005_incident_outcomes', `CREATE TABLE IF NOT EXISTS incident_outcomes (
      incident_id VARCHAR(80) NOT NULL PRIMARY KEY,
      outcome_json TEXT NOT NULL,
      actor_id VARCHAR(160) NOT NULL,
      recorded_at VARCHAR(40) NOT NULL
    )`)
    .enqueue('v006_incident_approvals', `CREATE TABLE IF NOT EXISTS incident_approvals (
      incident_id VARCHAR(80) NOT NULL PRIMARY KEY,
      plan_id VARCHAR(80) NOT NULL,
      actor_id VARCHAR(160) NOT NULL,
      approved_at VARCHAR(40) NOT NULL
    )`)
    .enqueue('v007_plan_result_capacity', 'ALTER TABLE recovery_plans MODIFY COLUMN result_json MEDIUMTEXT NOT NULL')
    .enqueue('v008_execution_leases', `CREATE TABLE IF NOT EXISTS execution_leases (
      plan_id VARCHAR(80) NOT NULL PRIMARY KEY,
      token VARCHAR(80) NOT NULL,
      expires_at BIGINT NOT NULL
    )`)
    .run();
}
