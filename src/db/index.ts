import { readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { Pool, type PoolConfig } from 'pg';
import { demoMode, demoSetupSql } from './demo.ts';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _pgliteClient: PGlite | undefined;
  var _localSchemaPromise: Promise<void> | undefined;
}

const hasRemotePostgresConfig = Boolean(
  process.env['DATABASE_URL'] || process.env['POSTGRES_URL'] || process.env['SQL_HOST'],
);

export const isLocalPglite =
  process.env['USE_LOCAL_DB'] === 'true' || !hasRemotePostgresConfig;

function buildPoolConfig(): PoolConfig {
  const connectionString = process.env['DATABASE_URL'] || process.env['POSTGRES_URL'];
  const isServerless = Boolean(process.env['VERCEL']);
  const explicitSsl = process.env['SQL_SSL'];

  if (connectionString) {
    const url = new URL(connectionString);
    if (url.hostname.endsWith('.pooler.supabase.com')) {
      // pg parses sslmode after the explicit TLS options and would discard our CA.
      url.searchParams.delete('sslmode');
      return {
        connectionString: url.href,
        ssl: { ca: readFileSync(path.resolve('src/db/supabase-ca.crt'), 'utf8'), rejectUnauthorized: true },
        max: isServerless ? 3 : 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000,
      };
    }
    const isLocal =
      connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
    const useSsl =
      explicitSsl === 'true'
        ? { rejectUnauthorized: false }
        : explicitSsl === 'false' || isLocal
          ? false
          : { rejectUnauthorized: false };

    return {
      connectionString,
      ssl: useSsl,
      max: isServerless ? 3 : 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    };
  }

  return {
    host: process.env['SQL_HOST'],
    port: process.env['SQL_PORT'] ? Number(process.env['SQL_PORT']) : undefined,
    user: process.env['SQL_USER'],
    password: process.env['SQL_PASSWORD'],
    database: process.env['SQL_DB_NAME'],
    ssl: explicitSsl === 'true' ? { rejectUnauthorized: false } : false,
    max: isServerless ? 3 : 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000,
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

function getLocalPglite(): PGlite {
  if (!global._pgliteClient) {
    // Vercel serverless /var/task is read-only; use /tmp for ephemeral local DB there.
    const isServerless = Boolean(process.env['VERCEL']);
    const dataDir = isServerless
      ? path.join('/tmp', 'nhfr-local-db')
      : path.resolve(process.cwd(), '.local-db');
    global._pgliteClient = new PGlite(dataDir);
  }
  return global._pgliteClient;
}

export async function ensureLocalSchema(): Promise<void> {
  if (!isLocalPglite) return;
  if (!global._localSchemaPromise) {
    global._localSchemaPromise = (async () => {
      const client = getLocalPglite();
      await client.waitReady;

      if (demoMode) {
        await client.exec(await demoSetupSql());
        return;
      }
      const migrationPath = path.resolve(
        process.cwd(),
        'supabase',
        'migrations',
        '001_nhfr_schema_and_rpc.sql',
      );
      const rawSql = await fs.readFile(migrationPath, 'utf8');
      // PGlite has gen_random_uuid() built in; pgcrypto extension is not needed.
      const sanitizedSql = rawSql.replace(/CREATE EXTENSION IF NOT EXISTS\s+"?pgcrypto"?\s*;/gi, '');
      await client.exec(sanitizedSql);
      await client.exec(await fs.readFile(path.join(path.dirname(migrationPath), '004_assignment_events.sql'), 'utf8'));
      await client.exec(await fs.readFile(path.join(path.dirname(migrationPath), '003_accounts.sql'), 'utf8'));
    })().catch((err) => {
      global._localSchemaPromise = undefined;
      throw err;
    });
  }
  return global._localSchemaPromise;
}

const pool = isLocalPglite ? undefined : createPool();
const pglite = isLocalPglite ? getLocalPglite() : undefined;

export const db = (
  isLocalPglite ? drizzlePglite(pglite!, { schema }) : drizzlePg(pool!, { schema })
) as ReturnType<typeof drizzlePg<typeof schema>>;

export { pool };
