import { demoMode, demoSetupSql } from '../src/db/demo.ts';
import { pool } from '../src/db/index.ts';
import { ensureSeedData } from '../src/db/seed.ts';

if (!demoMode || !pool) throw new Error('Set NHFR_DEMO_MODE=true and provide the target PostgreSQL connection.');
try {
  const client = await pool.connect();
  try {
    await client.query(await demoSetupSql());
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  await ensureSeedData();
  const result = await pool.query('SELECT count(*) AS referrals FROM nhfr_demo.referrals');
  console.log('Demo ready, referral count', result.rows[0].referrals);
} finally {
  await pool.end();
}
