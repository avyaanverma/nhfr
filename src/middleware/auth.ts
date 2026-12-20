import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { doctorProfiles, patients, userAccounts } from '../db/schema.ts';
import type { ActiveActor, DemoPersonaKey, UserRole } from '../types/nhfr.ts';

export interface AuthRequest extends Request {
  actor?: ActiveActor;
}

const DEMO_PERSONA_EMAILS: Record<DemoPersonaKey, string> = {
  dr_sharma: 'dr.sharma@nhfr.demo.in',
  dr_patel: 'dr.patel@nhfr.demo.in',
  dr_nair: 'dr.nair@nhfr.demo.in',
  patient_aarav: 'aarav.mehta@nhfr.demo.in',
  nhfr_admin: 'admin@nhfr.gov.demo.in',
};

async function hydrateActorFromUserRow(
  userRow: typeof userAccounts.$inferSelect,
  personaKey: DemoPersonaKey | null,
  isFirebaseAuthenticated: boolean,
): Promise<ActiveActor> {
  let doctorProfileId: string | null = null;
  let patientId: string | null = null;

  if (userRow.role === 'REFERRING_DOCTOR' || userRow.role === 'RECEIVING_DOCTOR') {
    const [doc] = await db
      .select({ id: doctorProfiles.id })
      .from(doctorProfiles)
      .where(eq(doctorProfiles.userId, userRow.id))
      .limit(1);
    doctorProfileId = doc?.id ?? null;
  } else if (userRow.role === 'PATIENT') {
    const [pat] = await db
      .select({ id: patients.id })
      .from(patients)
      .where(eq(patients.userId, userRow.id))
      .limit(1);
    patientId = pat?.id ?? null;
  }

  return {
    userId: userRow.id,
    email: userRow.email,
    fullName: userRow.fullName,
    role: userRow.role as UserRole,
    doctorProfileId,
    patientId,
    personaKey,
    isFirebaseAuthenticated,
  };
}

export const resolveActor = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const personaHeader = req.headers['x-nhfr-demo-persona'];
    const personaKey =
      typeof personaHeader === 'string' &&
      Object.prototype.hasOwnProperty.call(DEMO_PERSONA_EMAILS, personaHeader)
        ? (personaHeader as DemoPersonaKey)
        : null;

    const authHeader = req.headers.authorization;
    if (process.env['FIREBASE_PROJECT_ID'] && authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (token) {
        try {
          const { adminAuth } = await import('../lib/firebase-admin.ts');
          const decoded = await adminAuth.verifyIdToken(token);
          const email = decoded.email ?? `${decoded.uid}@firebase.nhfr.in`;
          const fullName = decoded.name || email.split('@')[0] || 'NHFR User';

          // Atomic upsert for Firebase-authenticated user
          const [upsertedUser] = await db
            .insert(userAccounts)
            .values({
              firebaseUid: decoded.uid,
              email,
              fullName,
              role: 'PATIENT',
            })
            .onConflictDoUpdate({
              target: userAccounts.email,
              set: {
                firebaseUid: decoded.uid,
              },
            })
            .returning();

          if (personaKey) {
            const demoEmail = DEMO_PERSONA_EMAILS[personaKey];
            const [demoUser] = await db
              .select()
              .from(userAccounts)
              .where(eq(userAccounts.email, demoEmail))
              .limit(1);
            if (demoUser) {
              req.actor = await hydrateActorFromUserRow(demoUser, personaKey, true);
              next();
              return;
            }
          }

          if (upsertedUser) {
            req.actor = await hydrateActorFromUserRow(upsertedUser, null, true);
            next();
            return;
          }
        } catch (err) {
          console.error('Firebase token verification failed:', err);
          if (!personaKey) {
            res.status(401).json({ error: 'Unauthorized: Invalid authentication token' });
            return;
          }
        }
      }
    }

    // Demo persona mode (when X-NHFR-Demo-Persona is active)
    if (personaKey) {
      const demoEmail = DEMO_PERSONA_EMAILS[personaKey];
      const [demoUser] = await db
        .select()
        .from(userAccounts)
        .where(eq(userAccounts.email, demoEmail))
        .limit(1);
      if (demoUser) {
        req.actor = await hydrateActorFromUserRow(demoUser, personaKey, false);
        next();
        return;
      }
    }

    // Default to unauthenticated unless persona or token provided
    res.status(401).json({ error: 'Unauthorized: Please sign in or select a demo workspace role.' });
  } catch (error) {
    console.error('Actor resolution failed:', error);
    res.status(500).json({ error: 'Authentication verification failed.' });
  }
};
