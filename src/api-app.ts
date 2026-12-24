import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { ensureSeedData } from './db/seed.ts';
import { installAccounts, resolveActor, type AuthRequest } from './middleware/auth.ts';
import {
  ReferralAccessError,
  acceptReferralOfferAtomic,
  advanceClosedLoopStatus,
  adminAssignDoctor,
  canReadPrescription,
  createDoctorByAdmin,
  createReferralWithBroadcast,
  decideVerification,
  declineOffer,
  generatePrescriptionUrlForActor,
  getAdminAnalytics,
  getAdminFacilities,
  getAdminReferralsWithAlerts,
  getAdminVerifications,
  getInlinePrescriptionForReferral,
  getNotificationsForActor,
  getPatientsList,
  getProviderPool,
  getPublicDirectory,
  getPublicNetworkStats,
  getReferralDetailForActor,
  getReferralsForActor,
  getSystemRules,
  markNotificationsRead,
  patientSelectDoctor,
  requestOfferInfo,
  runEscalationTick,
  toggleProviderAvailability,
  triggerPatientChoiceFallbackNow,
  updateComplaintCase,
  updateSystemRules,
} from './lib/referral-service.ts';
import {
  resolveSafePrescriptionFilePath,
  verifySignedPrescriptionToken,
} from './lib/signed-url.ts';
import {
  adminAssignDoctorSchema,
  createAdminDoctorSchema,
  createReferralSchema,
  declineOfferSchema,
  patientSelectDoctorSchema,
  requestInfoSchema,
  updateComplaintSchema,
  updateReferralStatusSchema,
  updateSystemSettingsSchema,
  updateVerificationSchema,
} from './lib/validations/referral.ts';

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  // Lightweight health check (does not trigger DB seed)
  app.get('/api/v1/health', (_req, res) => {
    res.json({ ok: true, service: 'nhfr-api' });
  });

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    if (req.method !== 'GET' && req.headers['sec-fetch-site'] === 'cross-site') {
      res.sendStatus(403);
      return;
    }
    next();
  });

  // Ensure seeded data lazily on API calls (no eager startup pool.connect)
  app.use('/api/v1', async (_req, res, next) => {
    try {
      await ensureSeedData();
      next();
    } catch (error) {
      console.error('Database initialization error:', error);
      res.status(503).json({ error: 'Database service initializing. Please retry.' });
    }
  });

  installAccounts(app);

  // Public Endpoints (Zero Patient PII)
  app.get('/api/v1/public/stats', async (_req, res) => {
    try {
      const stats = await getPublicNetworkStats();
      res.json(stats);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load stats' });
    }
  });

  app.get('/api/v1/public/directory', async (req, res) => {
    try {
      const specialty = typeof req.query['specialty'] === 'string' ? req.query['specialty'] : undefined;
      const city = typeof req.query['city'] === 'string' ? req.query['city'] : undefined;
      const search = typeof req.query['search'] === 'string' ? req.query['search'] : undefined;
      const doctors = await getPublicDirectory({ specialty, city, search });
      res.json({ doctors });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load directory' });
    }
  });

  // Signed Prescription File Endpoint (token verified, supports DB-inline & filesystem)
  app.get('/api/v1/prescriptions/signed', resolveActor, async (req: AuthRequest, res) => {
    try {
      const token = typeof req.query['token'] === 'string' ? req.query['token'] : '';
      const payload = verifySignedPrescriptionToken(token);
      if (!payload || payload.actorId !== req.actor?.userId || !(await canReadPrescription(payload.referralId, req.actor))) {
        res.status(403).json({ error: 'Invalid or expired prescription access link.' });
        return;
      }

      if (payload.storagePath === 'db-inline') {
        const inlineDoc = await getInlinePrescriptionForReferral(payload.referralId);
        if (!inlineDoc) {
          res.status(404).json({ error: 'Prescription document not found.' });
          return;
        }
        res.setHeader('Content-Type', inlineDoc.contentType);
        res.send(inlineDoc.buffer);
        return;
      }

      const filePath = resolveSafePrescriptionFilePath(payload.storagePath);
      if (!filePath) {
        res.status(403).json({ error: 'Invalid file reference.' });
        return;
      }

      const fileBytes = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const contentType =
        ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      res.setHeader('Content-Type', contentType);
      res.send(fileBytes);
    } catch (err) {
      console.error('Prescription file read error:', err);
      res.status(404).json({ error: 'Prescription document not found.' });
    }
  });

  // Actor-authenticated routes
  app.get('/api/v1/me', resolveActor, (req: AuthRequest, res) => {
    res.json({ actor: req.actor });
  });

  app.get('/api/v1/patients', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'REFERRING_DOCTOR' && req.actor?.role !== 'PLATFORM_ADMIN') {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const list = await getPatientsList(req.actor);
      res.json({ patients: list });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load patients' });
    }
  });

  // Notifications
  app.get('/api/v1/notifications', resolveActor, async (req: AuthRequest, res) => {
    try {
      const items = await getNotificationsForActor(req.actor!);
      res.json({ notifications: items });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load notifications' });
    }
  });

  app.post('/api/v1/notifications/read', resolveActor, async (req: AuthRequest, res) => {
    try {
      await markNotificationsRead(req.actor!);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update notifications' });
    }
  });

  // Referrals
  app.get('/api/v1/referrals', resolveActor, async (req: AuthRequest, res) => {
    try {
      await runEscalationTick();
      const list = await getReferralsForActor(req.actor!);
      res.json({ referrals: list });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch referrals' });
    }
  });

  app.post('/api/v1/referrals', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'REFERRING_DOCTOR') {
        res.status(403).json({ error: 'Only verified referring doctors can create referrals.' });
        return;
      }
      const parsed = createReferralSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message ?? 'Invalid referral submission.',
        });
        return;
      }
      const created = await createReferralWithBroadcast(parsed.data, req.actor);
      res.status(201).json({ referral: created });
    } catch (err) {
      res.status(err instanceof ReferralAccessError ? err.status : 500).json({ error: err instanceof Error ? err.message : 'Failed to create referral' });
    }
  });

  app.get('/api/v1/referrals/:id', resolveActor, async (req: AuthRequest, res) => {
    try {
      await runEscalationTick();
      const detail = await getReferralDetailForActor(String(req.params['id']), req.actor!);
      if (!detail) {
        res.status(404).json({ error: 'Referral not found or unauthorized.' });
        return;
      }
      res.json(detail);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch referral' });
    }
  });

  app.post('/api/v1/referrals/:id/prescription-url', resolveActor, async (req: AuthRequest, res) => {
    try {
      const result = await generatePrescriptionUrlForActor(String(req.params['id']), req.actor!);
      if (result.status !== 200) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ url: result.url, expiresInSeconds: result.expiresInSeconds });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to sign prescription URL' });
    }
  });

  app.post('/api/v1/referrals/:id/simulate-timeout', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'REFERRING_DOCTOR' && req.actor?.role !== 'PLATFORM_ADMIN') {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const updated = await triggerPatientChoiceFallbackNow(String(req.params['id']), req.actor!);
      if (!updated) {
        res.status(409).json({ error: 'Referral is no longer in BROADCASTING state.' });
        return;
      }
      res.json({ referral: updated });
    } catch (err) {
      res.status(err instanceof ReferralAccessError ? err.status : 500).json({ error: err instanceof Error ? err.message : 'Failed to simulate timeout' });
    }
  });

  app.post('/api/v1/referrals/:id/patient-select', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'PATIENT' && req.actor?.role !== 'PLATFORM_ADMIN') {
        res.status(403).json({ error: 'Only the patient can select a fallback specialist.' });
        return;
      }
      const parsed = patientSelectDoctorSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid specialist selection.' });
        return;
      }
      const result = await patientSelectDoctor(
        String(req.params['id']),
        parsed.data.doctorId,
        req.actor!,
      );
      if (!result.ok) {
        res.status(409).json({ error: result.error });
        return;
      }
      res.json({ referral: result.referral });
    } catch (err) {
      res.status(err instanceof ReferralAccessError ? err.status : 500).json({ error: err instanceof Error ? err.message : 'Failed to assign doctor' });
    }
  });

  app.patch('/api/v1/referrals/:id/status', resolveActor, async (req: AuthRequest, res) => {
    try {
      const parsed = updateReferralStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid status transition payload.' });
        return;
      }
      const updated = await advanceClosedLoopStatus(
        String(req.params['id']),
        parsed.data.status,
        parsed.data.closureSummary,
        req.actor!,
      );
      res.json({ referral: updated });
    } catch (err) {
      res.status(err instanceof ReferralAccessError ? err.status : 500).json({ error: err instanceof Error ? err.message : 'Failed to update status' });
    }
  });

  // Receiving Doctor / Provider Pool
  app.get('/api/v1/provider/pool', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'RECEIVING_DOCTOR') {
        res.status(403).json({ error: 'Receiving doctor workspace required.' });
        return;
      }
      await runEscalationTick();
      const pool = await getProviderPool(req.actor);
      res.json(pool);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load provider pool' });
    }
  });

  app.patch('/api/v1/provider/availability', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'RECEIVING_DOCTOR') {
        res.status(403).json({ error: 'Receiving doctor workspace required.' });
        return;
      }
      const accepting = Boolean(req.body?.acceptingReferrals);
      const result = await toggleProviderAvailability(req.actor, accepting);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update availability' });
    }
  });

  // Atomic First-to-Accept Offer Claim
  app.post('/api/v1/offers/:referralId/accept', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'RECEIVING_DOCTOR') {
        res.status(403).json({ error: 'Only receiving specialists can accept offers.' });
        return;
      }
      const result = await acceptReferralOfferAtomic(String(req.params['referralId']), req.actor);
      if (!result.ok) {
        res.status(result.status).json({ ok: false, reason: result.reason });
        return;
      }
      const prescUrl = result.referral.hasPrescription
        ? await generatePrescriptionUrlForActor(result.referral.id, req.actor)
        : null;
      res.json({
        ok: true,
        referral: result.referral,
        prescriptionUrl: prescUrl?.status === 200 ? prescUrl.url : null,
      });
    } catch (err) {
      res.status(err instanceof ReferralAccessError ? err.status : 500).json({ error: err instanceof Error ? err.message : 'Failed to accept offer' });
    }
  });

  app.post('/api/v1/offers/:referralId/decline', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'RECEIVING_DOCTOR') {
        res.status(403).json({ error: 'Only receiving specialists can decline offers.' });
        return;
      }
      const parsed = declineOfferSchema.safeParse(req.body ?? {});
      const reason = parsed.success ? parsed.data.reason : 'Slot unavailable';
      const result = await declineOffer(String(req.params['referralId']), reason, req.actor);
      res.json(result);
    } catch (err) {
      res.status(err instanceof ReferralAccessError ? err.status : 500).json({ error: err instanceof Error ? err.message : 'Failed to decline offer' });
    }
  });

  app.post('/api/v1/offers/:referralId/request-info', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'RECEIVING_DOCTOR') {
        res.status(403).json({ error: 'Only receiving specialists can request info.' });
        return;
      }
      const parsed = requestInfoSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please include a short clinical question.' });
        return;
      }
      const result = await requestOfferInfo(String(req.params['referralId']), parsed.data.note, req.actor);
      res.json(result);
    } catch (err) {
      res.status(err instanceof ReferralAccessError ? err.status : 500).json({ error: err instanceof Error ? err.message : 'Failed to send info request' });
    }
  });

  // System Worker Tick
  app.post('/api/v1/workers/escalation-tick', resolveActor, async (req: AuthRequest, res) => {
    if (req.actor?.role !== 'PLATFORM_ADMIN') return void res.sendStatus(403);
    try {
      res.json(await runEscalationTick());
    } catch {
      res.status(500).json({ error: 'Failed to run escalation.' });
    }
  });

  app.get('/api/v1/admin/referrals', resolveActor, async (req: AuthRequest, res) => {
    const actor = req.actor;
    if (actor?.role !== 'PLATFORM_ADMIN') {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    try {
      const tick = await runEscalationTick();
      const referralsList = await getAdminReferralsWithAlerts(actor);
      res.json({ referrals: referralsList, adminAlertsSent: tick.adminAlertsSent });
    } catch {
      res.status(500).json({ error: 'Failed to load referrals.' });
    }
  });

  app.get('/api/v1/admin/referrals/doctors', resolveActor, async (req: AuthRequest, res) => {
    if (req.actor?.role !== 'PLATFORM_ADMIN') {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    try {
      res.json({ doctors: await getPublicDirectory({ assignmentCandidates: true }) });
    } catch {
      res.status(500).json({ error: 'Failed to load receiving doctors.' });
    }
  });

  app.post('/api/v1/admin/referrals/:id/assign', resolveActor, async (req: AuthRequest, res) => {
    const actor = req.actor;
    if (actor?.role !== 'PLATFORM_ADMIN') {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    const id = z.string().uuid().safeParse(req.params.id);
    const input = adminAssignDoctorSchema.safeParse(req.body);
    if (!id.success || !input.success) {
      res.status(400).json({ error: 'Select a referral and verified receiving doctor.' });
      return;
    }
    try {
      res.json(await adminAssignDoctor(id.data, input.data.doctorId, input.data.note, actor));
    } catch (error) {
      if (error instanceof ReferralAccessError) {
        res.status(error.status).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Failed to assign doctor.' });
      }
    }
  });

  // Admin Portal Endpoints
  app.get('/api/v1/admin/verifications', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'PLATFORM_ADMIN' && req.actor?.role !== 'VERIFICATION_REVIEWER') {
        res.status(403).json({ error: 'Admin access required.' });
        return;
      }
      const verifications = await getAdminVerifications();
      res.json({ verifications });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load verifications' });
    }
  });

  app.patch('/api/v1/admin/verifications', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'PLATFORM_ADMIN' && req.actor?.role !== 'VERIFICATION_REVIEWER') {
        res.status(403).json({ error: 'Admin access required.' });
        return;
      }
      const parsed = updateVerificationSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid verification action payload.' });
        return;
      }
      const updated = await decideVerification(
        parsed.data.doctorId,
        parsed.data.action,
        parsed.data.reviewNotes,
        req.actor,
      );
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update verification' });
    }
  });

  app.get('/api/v1/admin/facilities', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'PLATFORM_ADMIN' && req.actor?.role !== 'VERIFICATION_REVIEWER') {
        res.status(403).json({ error: 'Admin access required.' });
        return;
      }
      const facilitiesList = await getAdminFacilities();
      res.json({ facilities: facilitiesList });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load facilities' });
    }
  });

  app.post('/api/v1/admin/doctors', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'PLATFORM_ADMIN' && req.actor?.role !== 'VERIFICATION_REVIEWER') {
        res.status(403).json({ error: 'Admin access required.' });
        return;
      }
      const parsed = createAdminDoctorSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message ?? 'Invalid doctor profile details.',
        });
        return;
      }
      const result = await createDoctorByAdmin(parsed.data, req.actor);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(201).json({ doctor: result.doctor });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create doctor' });
    }
  });

  app.get('/api/v1/admin/settings', resolveActor, async (req: AuthRequest, res) => {
    if (req.actor?.role !== 'PLATFORM_ADMIN') return void res.sendStatus(403);
    try {
      const rules = await getSystemRules();
      res.json({ rules });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load settings' });
    }
  });

  app.patch('/api/v1/admin/settings', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'PLATFORM_ADMIN') {
        res.status(403).json({ error: 'Platform admin access required.' });
        return;
      }
      const parsed = updateSystemSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid settings configuration.' });
        return;
      }
      const updated = await updateSystemRules(parsed.data);
      res.json({ rules: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save settings' });
    }
  });

  app.get('/api/v1/admin/analytics', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'PLATFORM_ADMIN') {
        res.status(403).json({ error: 'Platform admin access required.' });
        return;
      }
      const data = await getAdminAnalytics();
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load analytics' });
    }
  });

  app.patch('/api/v1/admin/complaints', resolveActor, async (req: AuthRequest, res) => {
    try {
      if (req.actor?.role !== 'PLATFORM_ADMIN') {
        res.status(403).json({ error: 'Platform admin access required.' });
        return;
      }
      const parsed = updateComplaintSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid complaint update payload.' });
        return;
      }
      const updated = await updateComplaintCase(
        parsed.data.complaintId,
        parsed.data.status,
        parsed.data.resolutionNotes,
      );
      res.json({ complaint: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update complaint' });
    }
  });

  return app;
}
