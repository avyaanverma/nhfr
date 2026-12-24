import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Never run the password-free workspace against the account tables.
export const demoMode = process.env.NHFR_DEMO_MODE === 'true';
export const demoSchema = 'nhfr_demo';

export async function demoSetupSql() {
  const read = (file: string) => readFile(path.resolve('supabase/migrations', file), 'utf8');
  const schema = await read('001_nhfr_schema_and_rpc.sql');
  // The service handles offers transactionally. Do not install the legacy definer RPC.
  const tables = schema.slice(schema.indexOf('-- 1. user_accounts'), schema.indexOf('-- Atomic First-to-Accept'));
  if (!tables.includes('CREATE TABLE IF NOT EXISTS system_settings')) throw new Error('Incomplete demo schema');
  return `
    BEGIN;
    CREATE SCHEMA IF NOT EXISTS ${demoSchema};
    REVOKE ALL ON SCHEMA ${demoSchema} FROM PUBLIC;
    SET LOCAL search_path TO ${demoSchema};
    ${tables}
    ${await read('004_assignment_events.sql')}
    REVOKE ALL ON ALL TABLES IN SCHEMA ${demoSchema} FROM PUBLIC;
    COMMIT;
  `;
}
