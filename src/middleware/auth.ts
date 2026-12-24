import { createHash, randomBytes } from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { demoMode } from '../db/demo.ts';
import { verifySignedPrescriptionToken } from '../lib/signed-url.ts';
import { db } from '../db/index.ts';
import {
  authLimits, credentials, doctorProfiles, facilities, patients, sessions, userAccounts,
} from '../db/schema.ts';
import { hashPassword, verifyPassword } from '../lib/password.ts';
import type { ActiveActor, UserRole } from '../types/nhfr.ts';

export interface AuthRequest extends Request {
  actor?: ActiveActor;
}

const cookieName = 'nhfr_account';
const lifetime = 8 * 60 * 60 * 1000;
const options = {
  httpOnly: true, sameSite: 'lax' as const, path: '/',
  secure: !!process.env.VERCEL || process.env.NODE_ENV === 'production',
};
const email = z.string().trim().toLowerCase().email().max(160);
const password = z.string().min(12).max(128);
const login = z.object({ email, password }).strict();
const base = { email, password, fullName: z.string().trim().min(2).max(120), city: z.string().trim().min(2).max(80) };
const signup = z.discriminatedUnion('role', [
  z.object({
    ...base, role: z.literal('PATIENT'), age: z.number().int().min(0).max(130),
    sex: z.enum(['MALE', 'FEMALE', 'OTHER']), phone: z.string().trim().min(7).max(20),
  }).strict(),
  z.object({
    ...base, role: z.enum(['REFERRING_DOCTOR', 'RECEIVING_DOCTOR']),
    specialty: z.string().trim().min(2).max(80), facilityId: z.string().uuid(),
    registrationNumber: z.string().trim().min(3).max(60).toUpperCase(),
  }).strict(),
]);

const digest = (value: string) => createHash('sha256').update(value).digest('hex');
function sessionKey(req: Request) {
  const token = req.headers.cookie?.split(/;\s*/).find(c => c.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : null;
}

async function startSession(req: Request, res: Response, userId: string) {
  const token = randomBytes(32).toString('hex');
  const previous = sessionKey(req);
  await db.transaction(async tx => {
    if (previous) await tx.delete(sessions).where(eq(sessions.tokenHash, previous));
    await tx.delete(sessions).where(lt(sessions.expiresAt, new Date()));
    await tx.insert(sessions).values({
      userId, tokenHash: digest(token), expiresAt: new Date(Date.now() + lifetime),
    });
  });
  res.cookie(cookieName, token, { ...options, maxAge: lifetime });
}

async function allowed(key: string, limit: number) {
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  const [counter] = await db.insert(authLimits).values({ bucket: digest(key), tries: 1, expiresAt })
    .onConflictDoUpdate({
      target: authLimits.bucket,
      set: {
        tries: sql`CASE WHEN auth_limits.expires_at <= now() THEN 1 ELSE auth_limits.tries + 1 END`,
        expiresAt: sql`CASE WHEN auth_limits.expires_at <= now() THEN excluded.expires_at ELSE auth_limits.expires_at END`,
      },
    }).returning();
  return counter.tries <= limit;
}

async function actorFor(user: typeof userAccounts.$inferSelect): Promise<ActiveActor | null> {
  if (!user.isActive) return null;
  const actor: ActiveActor = {
    userId: user.id, email: user.email, fullName: user.fullName, role: user.role as UserRole,
  };
  if (user.role === 'PATIENT') {
    const [profile] = await db.select({ id: patients.id }).from(patients).where(eq(patients.userId, user.id));
    if (!profile) return null;
    actor.patientId = profile.id;
  } else if (user.role === 'REFERRING_DOCTOR' || user.role === 'RECEIVING_DOCTOR') {
    const [doctor] = await db.select({ id: doctorProfiles.id }).from(doctorProfiles)
      .innerJoin(facilities, eq(doctorProfiles.facilityId, facilities.id))
      .where(and(eq(doctorProfiles.userId, user.id), eq(doctorProfiles.verificationStatus, 'VERIFIED'),
        eq(facilities.verificationStatus, 'VERIFIED')));
    if (!doctor) return null;
    actor.doctorProfileId = doctor.id;
  } else if (!['PLATFORM_ADMIN', 'VERIFICATION_REVIEWER'].includes(user.role)) return null;
  return actor;
}

const demoEmails = new Map([
  ['dr_sharma', 'dr.sharma@nhfr.demo.in'],
  ['dr_patel', 'dr.patel@nhfr.demo.in'],
  ['dr_nair', 'dr.nair@nhfr.demo.in'],
  ['patient_aarav', 'aarav.mehta@nhfr.demo.in'],
  ['nhfr_admin', 'admin@nhfr.gov.demo.in'],
]);

async function demoActor(req: Request) {
  // Image requests carry the signed link instead of the workspace header.
  const signedFile = req.path === '/api/v1/prescriptions/signed';
  const id = signedFile && typeof req.query.token === 'string'
    ? verifySignedPrescriptionToken(req.query.token)?.actorId : null;
  const email = demoEmails.get(req.get('X-NHFR-Demo-Persona') ?? 'dr_sharma');
  if (signedFile ? !id : !email) return null;
  const [user] = await db.select().from(userAccounts)
    .where(signedFile ? eq(userAccounts.id, id!) : eq(userAccounts.email, email!));
  if (!user || ![...demoEmails.values()].includes(user.email)) return null;
  return actorFor(user);
}

export async function resolveActor(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (demoMode) {
      const actor = await demoActor(req);
      if (!actor) {
        res.status(403).json({ error: 'Unavailable demo role or invalid file link.' });
        return;
      }
      req.actor = actor;
      next();
      return;
    }
    const key = sessionKey(req);
    if (key) {
      const [row] = await db.select({ user: userAccounts }).from(sessions)
        .innerJoin(userAccounts, eq(sessions.userId, userAccounts.id))
        .where(and(eq(sessions.tokenHash, key), gt(sessions.expiresAt, new Date())));
      const actor = row && await actorFor(row.user);
      if (actor) {
        req.actor = actor;
        next();
        return;
      }
    }
    res.status(401).json({ error: 'Sign in to continue.', reason: 'SESSION_REQUIRED' });
  } catch {
    res.status(503).json({ error: 'Could not check your session. Please retry.' });
  }
}

export function installAccounts(app: Express) {
  app.get('/api/v1/public/facilities', async (_req, res) => {
    try {
      const list = await db.select({ id: facilities.id, name: facilities.name, city: facilities.city })
        .from(facilities).where(eq(facilities.verificationStatus, 'VERIFIED')).orderBy(facilities.name);
      res.json({ facilities: list });
    } catch {
      res.status(503).json({ error: 'Could not load facilities.' });
    }
  });

  if (demoMode) {
    app.all(['/api/v1/signup', '/api/v1/session'], (_req, res) => {
      res.status(404).json({ error: 'This demo uses role selection. Accounts are disabled.' });
    });
    return;
  }

  app.delete('/api/v1/session', async (req, res) => {
    try {
      const key = sessionKey(req);
      if (key) await db.delete(sessions).where(eq(sessions.tokenHash, key));
      res.clearCookie(cookieName, options).sendStatus(204);
    } catch {
      res.status(503).json({ error: 'Could not sign out. Please retry.' });
    }
  });

  app.post(['/api/v1/session', '/api/v1/signup'], async (req, res, next) => {
    try {
      const parsed = email.safeParse(req.body?.email);
      if (!req.is('application/json') || !parsed.success) {
        res.status(400).json({ error: 'Enter a valid email address.' });
        return;
      }
      await db.delete(authLimits).where(lt(authLimits.expiresAt, new Date()));
      if (!(await allowed('ip:' + req.ip, 60)) || !(await allowed('email:' + parsed.data, 12))) {
        res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
        return;
      }
      next();
    } catch {
      res.status(503).json({ error: 'Sign-in is temporarily unavailable.' });
    }
  });

  app.post('/api/v1/signup', async (req, res) => {
    const parsed = signup.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Check your profile details and use a password of 12 to 128 characters.' });
      return;
    }
    const input = parsed.data;
    try {
      const passwordHash = await hashPassword(input.password);
      const userId = await db.transaction(async tx => {
        const [user] = await tx.insert(userAccounts).values({
          email: input.email, fullName: input.fullName, role: input.role,
          phone: input.role === 'PATIENT' ? input.phone : '',
        }).returning();
        await tx.insert(credentials).values({ userId: user.id, passwordHash });
        if (input.role === 'PATIENT') {
          await tx.insert(patients).values({
            userId: user.id, fullName: user.fullName, city: input.city, phone: input.phone,
            age: input.age, sex: input.sex,
          });
        } else {
          const [facility] = await tx.select().from(facilities).where(and(
            eq(facilities.id, input.facilityId), eq(facilities.verificationStatus, 'VERIFIED')));
          if (!facility) throw new Error('invalid facility');
          await tx.insert(doctorProfiles).values({
            userId: user.id, facilityId: facility.id, specialty: input.specialty, city: input.city,
            registrationNumber: input.registrationNumber, lat: facility.lat, lng: facility.lng,
            verificationStatus: 'PENDING', acceptingReferrals: input.role === 'RECEIVING_DOCTOR',
            experienceYears: 0, consultationFeeInr: 0,
          });
        }
        return user.id;
      });
      const pending = input.role !== 'PATIENT';
      if (!pending) await startSession(req, res, userId);
      res.status(201).json({ pending });
    } catch (error) {
      const err = error as { code?: string; cause?: { code?: string }; message?: string };
      if (err.code === '23505' || err.cause?.code === '23505') {
        res.status(409).json({ error: 'Email or registration number already registered. Try signing in.' });
      } else if (err.message === 'invalid facility') {
        res.status(400).json({ error: 'Select an available facility.' });
      } else res.status(503).json({ error: 'Could not create account. Please retry.' });
    }
  });

  app.post('/api/v1/session', async (req, res) => {
    const parsed = login.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter your email and password.' });
      return;
    }
    try {
      const [row] = await db.select({ user: userAccounts, passwordHash: credentials.passwordHash })
        .from(userAccounts).innerJoin(credentials, eq(credentials.userId, userAccounts.id))
        .where(eq(userAccounts.email, parsed.data.email));
      const valid = await verifyPassword(parsed.data.password, row?.passwordHash);
      if (!row || !valid) {
        res.status(401).json({ error: 'Incorrect email or password.' });
        return;
      }
      if (!(await actorFor(row.user))) {
        res.status(403).json({ error: 'Your account is awaiting approval or inactive. Contact your administrator.' });
        return;
      }
      await startSession(req, res, row.user.id);
      res.json({ ok: true });
    } catch {
      res.status(503).json({ error: 'Unable to sign in. Please retry.' });
    }
  });
}
