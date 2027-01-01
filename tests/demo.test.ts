import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('password-free demo, alert thresholds, assignment and reassignment', async t => {
  const root = process.cwd();
  const dir = mkdtempSync(join(tmpdir(), 'nhfr-accounts-'));
  symlinkSync(join(root, 'supabase'), join(dir, 'supabase'));
  symlinkSync(join(root, 'src'), join(dir, 'src'));
  process.chdir(dir);
  process.env.USE_LOCAL_DB = 'true';
  delete process.env.VERCEL;
  process.env.NHFR_DEMO_MODE = 'true';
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
  const call = async (path: string, role = 'nhfr_admin', status = 200, body?: object) => {
    const response = await fetch(base + path, {
      headers: { 'X-NHFR-Demo-Persona': role, 'Content-Type': 'application/json' },
      method: body ? 'POST' : 'GET', body: JSON.stringify(body),
    });
    assert.equal(response.status, status, path + ' returned ' + response.status);
    return response.json();
  };
  for (const persona of ['dr_sharma', 'dr_patel', 'dr_nair', 'nhfr_admin', 'patient_aarav']) {
    assert.ok((await call('me', persona)).actor.userId);
  }
  await call('me', 'invalid', 403);
  await call('signup', 'dr_sharma', 404, {});
  await call('session', 'dr_sharma', 404, {});
  const db = global._pgliteClient!;
  assert.equal((await db.query<{ existing: string | null }>("SELECT to_regclass('public.user_accounts') AS existing")).rows[0].existing, null);
  await call('admin/referrals', 'patient_aarav', 403);
  await db.exec(`UPDATE nhfr_demo.referrals SET created_at=now()-interval '181 minutes' WHERE status='PATIENT_CHOICE_OPEN';
    UPDATE nhfr_demo.referrals SET urgency='EMERGENCY', created_at=now()-interval '29 minutes' WHERE status='BROADCASTING'`);
  const queue = await call('admin/referrals');
  assert.equal(queue.adminAlertsSent, 1);
  assert.equal(queue.referrals.length, 4);
  await db.exec("UPDATE nhfr_demo.referrals SET created_at=now()-interval '31 minutes' WHERE status='BROADCASTING'");
  assert.equal((await call('admin/referrals')).adminAlertsSent, 1);
  assert.equal((await call('admin/referrals')).adminAlertsSent, 0);
  const find = (status: string) => queue.referrals.find((row: {status:string}) => row.status === status).id;
  const id = find('BROADCASTING');
  const route = 'admin/referrals/' + id + '/assign';
  const patel = (await call('me', 'dr_patel')).actor.doctorProfileId;
  const nair = (await call('me', 'dr_nair')).actor.doctorProfileId;
  const sharma = (await call('me', 'dr_sharma')).actor.doctorProfileId;
  const { doctors } = await call('admin/referrals/doctors');
  assert.ok(doctors.some((d: {id:string}) => d.id === patel));
  assert.ok(!doctors.some((d: {id:string}) => d.id === sharma));
  await call(route, 'patient_aarav', 403, {doctorId: patel});
  await call(route, 'nhfr_admin', 409, {doctorId: sharma});
  await call('admin/referrals/' + find('CLOSED') + '/assign', 'nhfr_admin', 409, {doctorId: patel});
  const assignment = await call(route, 'nhfr_admin', 200, {doctorId: patel, note: 'Test assignment'});
  assert.equal(assignment.referral.assignedDoctor.id, patel);
  const { notifications: assignedNotifications } = await call('notifications', 'dr_patel');
  assert.ok(assignedNotifications.some((n: { referralId: string; body: string }) => n.referralId === id && n.body.includes('NHRS Admin assigned')));
  const { url } = await call('referrals/' + id + '/prescription-url', 'dr_patel', 200, {});
  const image = new URL(url, base);
  assert.equal((await fetch(image)).status, 200);
  await call(route, 'nhfr_admin', 200, {doctorId: patel});
  await call(route, 'nhfr_admin', 200, {doctorId: nair});
  assert.equal((await fetch(image)).status, 403);
  const count = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM nhfr_demo.referral_events WHERE event_type='ADMIN_MANUAL_ASSIGNED'");
  assert.equal(count.rows[0].n, 2);

  // Refer an unlinked patient onward, preserving the receiving doctor's identity.
  const patientId = assignment.referral.patient.id;
  await db.query('UPDATE nhfr_demo.patients SET user_id = NULL WHERE id = $1', [patientId]);
  const hasId = (items: {id:string}[], target: string) => items.some(item => item.id === target);
  assert.ok(hasId((await call('patients', 'dr_nair')).patients, patientId));
  assert.ok(!hasId((await call('patients', 'dr_patel')).patients, patientId));
  const body = {
    patientId, consentGiven: true, specialty: 'Cardiology', urgency: 'ROUTINE',
    triageSummary: 'Fictional test case', clinicalNotes: 'Demo referral to another clinician',
    targetCity: 'Bengaluru', broadcastMode: 'MANUAL_POOL', manualDoctorIds: [nair, patel],
  };
  await call('referrals', 'patient_aarav', 403, body);
  await call('referrals', 'nhfr_admin', 403, body);
  await call('referrals', 'dr_patel', 404, body);
  await call('referrals', 'dr_nair', 400, { ...body, consentGiven: false });
  for (const [persona, doctorId] of [['dr_sharma', sharma], ['dr_nair', nair]]) {
    const { referral } = await call('referrals', persona, 201, body);
    assert.equal(referral.referringDoctor.id, doctorId);
    assert.ok(hasId((await call('referrals?direction=sent', persona)).referrals, referral.id));
    if (persona === 'dr_nair') {
      assert.equal(referral.totalNotifiedCount, 1);
      assert.ok(!hasId((await call('referrals', persona)).referrals, referral.id));
      assert.ok(hasId((await call('referrals', persona)).referrals, id));
      assert.ok(!hasId((await call('referrals?direction=sent', 'dr_patel')).referrals, referral.id));
      await call('admin/referrals/' + referral.id + '/assign', 'nhfr_admin', 409, {doctorId: nair});
      await call('offers/' + referral.id + '/accept', 'dr_patel', 200, {});
      const { notifications } = await call('notifications', persona);
      assert.ok(notifications.some((n: { referralId: string; sentByMe: boolean }) => n.referralId === referral.id && n.sentByMe));
      const { referral: tracked } = await call('referrals/' + referral.id, persona);
      assert.equal(tracked.assignedDoctor.id, patel);
    }
  }
});
