import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env['DATABASE_URL'] || process.env['POSTGRES_URL'];

function buildDbCredentials() {
  if (connectionString) {
    return { url: connectionString };
  }

  const sqlHost = process.env['SQL_HOST'];
  const sqlDbName = process.env['SQL_DB_NAME'];
  const user = process.env['SQL_ADMIN_USER'] || process.env['SQL_USER'];
  const password = process.env['SQL_ADMIN_PASSWORD'] || process.env['SQL_PASSWORD'];

  if (!sqlHost) throw new Error('Set DATABASE_URL or SQL_HOST in environment variables.');
  if (!sqlDbName) throw new Error('Set DATABASE_URL or SQL_DB_NAME in environment variables.');
  if (!user) throw new Error('Set DATABASE_URL or SQL_ADMIN_USER in environment variables.');
  if (!password) throw new Error('Set DATABASE_URL or SQL_ADMIN_PASSWORD in environment variables.');

  return {
    host: sqlHost,
    user,
    password,
    database: sqlDbName,
    ssl: process.env['SQL_SSL'] === 'true' ? { rejectUnauthorized: false } : false,
  };
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: buildDbCredentials(),
  verbose: true,
});
