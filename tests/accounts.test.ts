import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('email accounts, approval, role boundaries and revocation', async t => {
  const root = process.cwd();
  const dir = mkdtempSync(join(tmpdir(), 'nhfr-accounts-'));
  symlinkSync(join(root, 'supabase'), join(dir, 'supabase'));
  process.chdir(dir);
  process.env.USE_LOCAL_DB = 'true';
  delete process.env.VERCEL;
  delete process.env.NHFR_DEMO_MODE;
  const { createApiApp } = await import('../src/api-app.ts');
  const server = createApiApp().listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    await global._pgliteClient?.close();
    process.chdir(root);
    rmSync(dir, { recursive: true, force: true });
  });
  await new Promise(resolve => server.once('listening', resolve));
  const address = server.address();
  assert(address && typeof address !== 'string');
  const base = 'http://127.0.0.1:' + address.port + '/api/v1/';
  const call = async (path: string, status: number, cookie = '', body?: object, method = body ? 'POST' : 'GET') => {
    const response = await fetch(base + path, {
      method, headers: { cookie, 'Content-Type': 'application/json', 'X-NHFR-Demo-Persona': 'nhfr_admin' },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, status, method + ' ' + path + ' returned ' + response.status);
    return response;
  };
  const getCookie = (res: Response) => res.headers.get('set-cookie')!.split(';')[0];
  const password = randomBytes(24).toString('hex');
  const login = { email: 'Test@example.org', password };
  const patient = { ...login, role: 'PATIENT', fullName: 'Test User', city: 'Mumbai', age: 30, sex: 'OTHER', phone: '0000000000' };
  await call('me', 401, 'nhfr_session=old');
  await call('signup', 400, '', { ...patient, role: 'PLATFORM_ADMIN' });
  await call('signup', 400, '', { ...patient, password: 'short' });
  const signedIn = getCookie(await call('signup', 201, '', patient));
  const actor = (await (await call('me', 200, signedIn)).json()).actor;
  assert.equal(actor.role, 'PATIENT');
  assert.ok(actor.patientId);
  await call('signup', 409, '', { ...patient, email: login.email.toLowerCase() });
  await call('admin/settings', 403, signedIn);
  await call('admin/verifications', 403, signedIn);
  await call('provider/pool', 403, signedIn);
  await call('patients', 403, signedIn);
  await call('workers/escalation-tick', 403, signedIn, {});
  await call('session', 204, signedIn, undefined, 'DELETE');
  await call('me', 401, signedIn);
  await call('session', 401, '', { ...login, password: password + 'x' });
  const renewed = getCookie(await call('session', 200, '', login));
  assert.notEqual(renewed, signedIn);
  const db = global._pgliteClient!;
  await db.exec("UPDATE account_sessions SET expires_at = now() - interval '1 hour'");
  await call('me', 401, renewed);
  const [facility] = (await (await call('public/facilities', 200)).json()).facilities;
  const { hashPassword } = await import('../src/lib/password.ts');
  const admin = { email: 'admin@nhfr.gov.demo.in', password };
  await db.query('INSERT INTO account_credentials SELECT id, $1 FROM user_accounts WHERE email=$2', [await hashPassword(password), admin.email]);
  const adminCookie = getCookie(await call('session', 200, '', admin));
  for (const role of ['REFERRING_DOCTOR', 'RECEIVING_DOCTOR']) {
    const creds = { email: role.toLowerCase() + '@example.org', password };
    const doc = { ...creds, fullName: 'Test Doctor', role, city: facility.city, specialty: 'Cardiology',
      registrationNumber: 'TEST-' + role, facilityId: facility.id };
    const registration = await call('signup', 201, '', doc);
    assert.equal(registration.headers.get('set-cookie'), null);
    await call('session', 403, '', creds);
    const queue = (await (await call('admin/verifications', 200, adminCookie)).json()).verifications;
    const doctorId = queue.find((d: {email: string}) => d.email === creds.email).doctorId;
    await call('admin/verifications', 200, adminCookie, { doctorId, action: 'VERIFY' }, 'PATCH');
    const cookie = getCookie(await call('session', 200, '', creds));
    assert.equal((await (await call('me', 200, cookie)).json()).actor.role, role);
    await call('patients', role === 'REFERRING_DOCTOR' ? 200 : 403, cookie);
    await call('provider/pool', role === 'RECEIVING_DOCTOR' ? 200 : 403, cookie);
    await call('admin/settings', 403, cookie);
    await call('admin/verifications', 200, adminCookie, { doctorId, action: 'SUSPEND' }, 'PATCH');
    await call('me', 401, cookie);
  }
});
