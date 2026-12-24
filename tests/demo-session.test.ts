import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import express from 'express';
import { installDemoSession } from '../src/middleware/demo-session.ts';

test('demo access protects private routes independently of persona', async t => {
  const previous = process.env.NHFR_DEMO_CODE;
  const code = randomBytes(32).toString('hex');
  process.env.NHFR_DEMO_CODE = code;
  const app = express();
  app.use(express.json());
  installDemoSession(app);
  if (previous === undefined) delete process.env.NHFR_DEMO_CODE;
  else process.env.NHFR_DEMO_CODE = previous;
  app.all('/api/*', (_, res) => res.sendStatus(200));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => { server.close(); });
  await new Promise(resolve => server.once('listening', resolve));
  const address = server.address();
  assert(address && typeof address !== 'string');
  const request = (path: string, options?: RequestInit) =>
    fetch('http://127.0.0.1:' + address.port + '/api/v1/' + path, options);
  const login = (value: string) => request('session', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: value }),
  });
  assert.equal((await request('public/directory')).status, 200);
  assert.equal((await request('admin/settings', { headers: { 'X-NHFR-Demo-Persona': 'nhfr_admin' } })).status, 401);
  assert.equal((await request('workers/escalation-tick', { method: 'POST' })).status, 401);
  assert.equal((await login('wrong')).status, 401);
  const result = await login(code);
  assert.equal(result.status, 200);
  const header = result.headers.get('set-cookie')!;
  assert.match(header, /HttpOnly/);
  assert.match(header, /SameSite=Lax/);
  const cookie = header.split(';')[0];
  const access = (value: string) => request('me', { headers: { cookie: value } });
  assert.equal((await access(cookie)).status, 200);
  assert.equal((await access(cookie + '0')).status, 401);
  const logout = await request('session', { method: 'DELETE', headers: { cookie } });
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie')!, /Expires=Thu, 01 Jan 1970/);
  assert.equal((await access('')).status, 401);
  t.mock.method(Date, 'now', () => Number(cookie.split('=')[1].split('.')[0]) + 1);
  assert.equal((await access(cookie)).status, 401);
});
