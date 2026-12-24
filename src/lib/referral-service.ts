import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { and, asc, desc, eq, exists, gt, inArray, isNotNull, isNull, lte, ne, notExists, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  complaintCases,
  consentRecords,
  credentialEvidence,
  doctorProfiles,
  facilities,
  notifications,
  patients,
  referralEvents,
  referralOffers,
  referrals,
  systemSettings,
  userAccounts,
} from '../db/schema.ts';
import {
  PRIVATE_PRESCRIPTION_DIR,
  createSignedPrescriptionToken,
} from './signed-url.ts';
import type {
  ActiveActor,
  DirectoryDoctor,
  ProviderOfferItem,
  ReferralEventItem,
  ReferralSummary,
  SystemRules,
} from '../types/nhfr.ts';

export class ReferralAccessError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

const activeOfferStatuses = ['PENDING', 'VIEWED', 'INFO_REQUESTED'];

function sanitizeError(context: string, error: unknown): never {
  if (error instanceof ReferralAccessError) throw error;
  console.error(`${context}:`, error);
  throw new Error('Database operation failed. Please try again.', { cause: error });
}

export async function getSystemRules(): Promise<SystemRules> {
  try {
    const [row] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, 'broadcast_rules'))
      .limit(1);
    const val = (row?.value ?? {}) as Partial<SystemRules>;
    return {
      default_wave_size: val.default_wave_size ?? 20,
      wave_escalation_minutes: val.wave_escalation_minutes ?? 5,
      urgent_timeout_minutes: val.urgent_timeout_minutes ?? 20,
      routine_timeout_minutes: val.routine_timeout_minutes ?? 120,
      max_prescription_size_mb: val.max_prescription_size_mb ?? 5,
    };
  } catch (error) {
    return sanitizeError('getSystemRules', error);
  }
}

export async function updateSystemRules(rules: SystemRules) {
  try {
    await db
      .insert(systemSettings)
      .values({ key: 'broadcast_rules', value: rules })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: { value: rules },
      });
    return rules;
  } catch (error) {
    return sanitizeError('updateSystemRules', error);
  }
}

export async function getPublicDirectory(filters?: {
  specialty?: string;
  city?: string;
  search?: string;
  includePending?: boolean;
  assignmentCandidates?: boolean;
}): Promise<DirectoryDoctor[]> {
  try {
    const rows = await db
      .select({
        id: doctorProfiles.id,
        userId: doctorProfiles.userId,
        fullName: userAccounts.fullName,
        facilityId: facilities.id,
        facilityName: facilities.name,
        facilityType: facilities.type,
        facilityAddress: facilities.address,
        emergencyPhone: facilities.emergencyPhone,
        registrationNumber: doctorProfiles.registrationNumber,
        specialty: doctorProfiles.specialty,
        subSpecialty: doctorProfiles.subSpecialty,
        experienceYears: doctorProfiles.experienceYears,
        consultationFeeInr: doctorProfiles.consultationFeeInr,
        city: doctorProfiles.city,
        state: facilities.state,
        acceptingReferrals: doctorProfiles.acceptingReferrals,
        verificationStatus: doctorProfiles.verificationStatus,
        ratingAvg: doctorProfiles.ratingAvg,
      })
      .from(doctorProfiles)
      .innerJoin(userAccounts, eq(doctorProfiles.userId, userAccounts.id))
      .innerJoin(facilities, eq(doctorProfiles.facilityId, facilities.id))
      .where(filters?.assignmentCandidates ? eligibleReceivingDoctor : undefined)
      .orderBy(desc(doctorProfiles.ratingAvg));

    return rows.filter((d) => {
      if (!filters?.includePending && d.verificationStatus !== 'VERIFIED') return false;
      if (!filters?.assignmentCandidates && !filters?.includePending && !d.acceptingReferrals && d.specialty === 'General Medicine') {
        // Referring triage clinicians who turned off incoming referrals don't appear in receiving directory
        return false;
      }
      if (filters?.specialty && filters.specialty !== 'ALL' && d.specialty !== filters.specialty) {
        return false;
      }
      if (filters?.city && filters.city !== 'ALL' && d.city.toLowerCase() !== filters.city.toLowerCase()) {
        return false;
      }
      if (filters?.search) {
        const q = filters.search.toLowerCase();
        const hay = `${d.fullName} ${d.specialty} ${d.subSpecialty} ${d.facilityName} ${d.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  } catch (error) {
    return sanitizeError('getPublicDirectory', error);
  }
}

export async function getPublicNetworkStats() {
  try {
    const [allRefs, allDocs, allFacs] = await Promise.all([
      db.select({ status: referrals.status }).from(referrals),
      db
        .select({ id: doctorProfiles.id })
        .from(doctorProfiles)
        .where(eq(doctorProfiles.verificationStatus, 'VERIFIED')),
      db
        .select({ id: facilities.id, name: facilities.name, city: facilities.city, emergencyPhone: facilities.emergencyPhone })
        .from(facilities)
        .where(eq(facilities.verificationStatus, 'VERIFIED')),
    ]);

    return {
      verifiedDoctorsCount: allDocs.length,
      verifiedFacilitiesCount: allFacs.length,
      totalReferralsCoordinated: allRefs.length,
      activeBroadcastsCount: allRefs.filter((r) => r.status === 'BROADCASTING').length,
      emergencyHubs: allFacs.slice(0, 4),
    };
  } catch (error) {
    return sanitizeError('getPublicNetworkStats', error);
  }
}

export function canRefer(actor?: ActiveActor): actor is ActiveActor & { doctorProfileId: string } {
  return !!actor?.doctorProfileId &&
    (actor.role === 'REFERRING_DOCTOR' || actor.role === 'RECEIVING_DOCTOR');
}

function hasPatientRelationship(doctorId: string) {
  return exists(db.select({ id: referrals.id }).from(referrals).where(and(
    eq(referrals.patientId, patients.id),
    or(eq(referrals.referringDoctorId, doctorId), eq(referrals.assignedDoctorId, doctorId)),
  )));
}

export async function getPatientsList(actor: ActiveActor) {
  try {
    if (actor.role === 'PLATFORM_ADMIN') {
      return await db.select().from(patients).orderBy(desc(patients.createdAt));
    }
    if (!canRefer(actor)) return [];
    return await db
      .select()
      .from(patients)
      .where(hasPatientRelationship(actor.doctorProfileId))
      .orderBy(desc(patients.createdAt));
  } catch (error) {
    return sanitizeError('getPatientsList', error);
  }
}

async function buildReferralSummary(
  row: typeof referrals.$inferSelect,
  actor: ActiveActor,
): Promise<ReferralSummary> {
  const [patRows, refDocRows, offerRows] = await Promise.all([
    db.select().from(patients).where(eq(patients.id, row.patientId)).limit(1),
    db
      .select({
        id: doctorProfiles.id,
        fullName: userAccounts.fullName,
        phone: userAccounts.phone,
        facilityName: facilities.name,
        city: doctorProfiles.city,
      })
      .from(doctorProfiles)
      .innerJoin(userAccounts, eq(doctorProfiles.userId, userAccounts.id))
      .innerJoin(facilities, eq(doctorProfiles.facilityId, facilities.id))
      .where(eq(doctorProfiles.id, row.referringDoctorId))
      .limit(1),
    db.select().from(referralOffers).where(eq(referralOffers.referralId, row.id)),
  ]);

  let assignedDoctor: ReferralSummary['assignedDoctor'] = null;
  if (row.assignedDoctorId) {
    const [assignedRow] = await db
      .select({
        id: doctorProfiles.id,
        fullName: userAccounts.fullName,
        phone: userAccounts.phone,
        facilityName: facilities.name,
        facilityAddress: facilities.address,
        specialty: doctorProfiles.specialty,
        city: doctorProfiles.city,
        consultationFeeInr: doctorProfiles.consultationFeeInr,
      })
      .from(doctorProfiles)
      .innerJoin(userAccounts, eq(doctorProfiles.userId, userAccounts.id))
      .innerJoin(facilities, eq(doctorProfiles.facilityId, facilities.id))
      .where(eq(doctorProfiles.id, row.assignedDoctorId))
      .limit(1);
    if (assignedRow) assignedDoctor = assignedRow;
  }

  const pat = patRows[0];
  const refDoc = refDocRows[0];

  // STRICT PRE-ACCEPTANCE PII MASKING RULE
  const isReferringOwner = actor.doctorProfileId === row.referringDoctorId;
  const isAssignedWinner = actor.doctorProfileId != null && actor.doctorProfileId === row.assignedDoctorId;
  const isPatientOwner = actor.patientId != null && actor.patientId === row.patientId;
  const isAdmin = actor.role === 'PLATFORM_ADMIN';
  const piiUnlocked = isReferringOwner || isAssignedWinner || isPatientOwner || isAdmin;

  const offerStats = {
    notified: Math.max(row.totalNotifiedCount, offerRows.length),
    viewed: offerRows.filter((o) => ['VIEWED', 'ACCEPTED', 'INFO_REQUESTED'].includes(o.status)).length,
    declined: offerRows.filter((o) => o.status === 'DECLINED').length,
    infoRequested: offerRows.filter((o) => o.status === 'INFO_REQUESTED').length,
  };

  return {
    id: row.id,
    referralCode: row.referralCode,
    specialty: row.specialty,
    urgency: row.urgency as ReferralSummary['urgency'],
    triageSummary: row.triageSummary,
    targetCity: row.targetCity,
    targetRadiusKm: row.targetRadiusKm,
    broadcastMode: row.broadcastMode as ReferralSummary['broadcastMode'],
    waveSize: row.waveSize,
    currentWave: row.currentWave,
    totalNotifiedCount: row.totalNotifiedCount,
    status: row.status as ReferralSummary['status'],
    responseDeadlineAt: row.responseDeadlineAt.toISOString(),
    acceptedAt: row.acceptedAt ? row.acceptedAt.toISOString() : null,
    attendedAt: row.attendedAt ? row.attendedAt.toISOString() : null,
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    closureSummary: piiUnlocked ? row.closureSummary : null,
    createdAt: row.createdAt.toISOString(),
    hasPrescription: Boolean(row.prescriptionImagePath),
    hasShortMessage: Boolean(row.shortMessage && row.shortMessage.trim().length > 0),
    piiUnlocked,
    patient: {
      id: piiUnlocked ? pat.id : '',
      fullName: piiUnlocked ? pat.fullName : null,
      age: pat.age,
      sex: pat.sex,
      phone: piiUnlocked ? pat.phone : null,
      city: pat.city,
      abhaId: piiUnlocked ? pat.abhaId : null,
    },
    clinicalNotes: piiUnlocked ? row.clinicalNotes : null,
    shortMessage: piiUnlocked ? row.shortMessage : null,
    referringDoctor: {
      id: refDoc.id,
      fullName: refDoc.fullName,
      facilityName: refDoc.facilityName,
      city: refDoc.city,
      phone: piiUnlocked ? refDoc.phone : null,
    },
    assignedDoctor,
    offerStats,
  };
}

export async function getReferralsForActor(actor: ActiveActor, sent = false): Promise<ReferralSummary[]> {
  try {
    let rows: (typeof referrals.$inferSelect)[] = [];

    if (actor.role === 'PLATFORM_ADMIN') {
      rows = await db.select().from(referrals).orderBy(desc(referrals.createdAt)).limit(50);
    } else if (canRefer(actor) && (sent || actor.role === 'REFERRING_DOCTOR')) {
      rows = await db
        .select()
        .from(referrals)
        .where(eq(referrals.referringDoctorId, actor.doctorProfileId))
        .orderBy(desc(referrals.createdAt))
        .limit(50);
    } else if (actor.role === 'PATIENT' && actor.patientId) {
      rows = await db
        .select()
        .from(referrals)
        .where(eq(referrals.patientId, actor.patientId))
        .orderBy(desc(referrals.createdAt))
        .limit(50);
    } else if (actor.role === 'RECEIVING_DOCTOR' && actor.doctorProfileId) {
      rows = await db
        .select()
        .from(referrals)
        .where(eq(referrals.assignedDoctorId, actor.doctorProfileId))
        .orderBy(desc(referrals.createdAt))
        .limit(50);
    }

    return Promise.all(rows.map((r) => buildReferralSummary(r, actor)));
  } catch (error) {
    return sanitizeError('getReferralsForActor', error);
  }
}

export async function getReferralDetailForActor(
  referralId: string,
  actor: ActiveActor,
): Promise<{ referral: ReferralSummary; events: ReferralEventItem[]; consent: { consentGiven: boolean; capturedAt: string; scope: string } | null } | null> {
  try {
    const [row] = await db.select().from(referrals).where(eq(referrals.id, referralId)).limit(1);
    if (!row) return null;

    const isReferringOwner = actor.doctorProfileId === row.referringDoctorId;
    const isAssignedWinner = actor.doctorProfileId != null && actor.doctorProfileId === row.assignedDoctorId;
    const isPatientOwner = actor.patientId != null && actor.patientId === row.patientId;
    const isAdmin = actor.role === 'PLATFORM_ADMIN';

    let hasOffer = false;
    if (actor.role === 'RECEIVING_DOCTOR' && actor.doctorProfileId) {
      const [offer] = await db
        .select()
        .from(referralOffers)
        .where(
          and(
            eq(referralOffers.referralId, referralId),
            eq(referralOffers.targetDoctorId, actor.doctorProfileId),
          ),
        )
        .limit(1);
      hasOffer = !!offer && row.status === 'BROADCASTING' &&
        row.responseDeadlineAt > new Date() && activeOfferStatuses.includes(offer.status);
      if (hasOffer && offer?.status === 'PENDING') {
        await db
          .update(referralOffers)
          .set({ status: 'VIEWED', viewedAt: new Date() })
          .where(and(eq(referralOffers.id, offer.id), eq(referralOffers.status, 'PENDING')));
        await db.insert(referralEvents).values({
          referralId,
          actorId: actor.userId,
          actorRole: actor.role,
          eventType: 'OFFER_VIEWED',
          metadata: { doctorName: actor.fullName },
        });
      }
    }

    if (!isReferringOwner && !isAssignedWinner && !isPatientOwner && !isAdmin && !hasOffer) {
      return null;
    }

    const [summary, eventRows, consentRows] = await Promise.all([
      buildReferralSummary(row, actor),
      db
        .select()
        .from(referralEvents)
        .where(eq(referralEvents.referralId, referralId))
        .orderBy(referralEvents.createdAt),
      db.select().from(consentRecords).where(eq(consentRecords.referralId, referralId)).limit(1),
    ]);

    return {
      referral: summary,
      events: (summary.piiUnlocked ? eventRows : []).map((e) => ({
        id: e.id,
        referralId: e.referralId,
        actorId: e.actorId,
        actorRole: e.actorRole,
        eventType: e.eventType,
        metadata: (e.metadata ?? {}) as Record<string, unknown>,
        createdAt: e.createdAt.toISOString(),
      })),
      consent: summary.piiUnlocked && consentRows[0]
        ? {
            consentGiven: consentRows[0].consentGiven,
            capturedAt: consentRows[0].capturedAt.toISOString(),
            scope: consentRows[0].scope,
          }
        : null,
    };
  } catch (error) {
    return sanitizeError('getReferralDetailForActor', error);
  }
}

function canReadReferralPrescription(row: typeof referrals.$inferSelect, actor: ActiveActor) {
  return actor.role === 'PLATFORM_ADMIN'
    || actor.doctorProfileId === row.referringDoctorId
    || (actor.doctorProfileId != null && actor.doctorProfileId === row.assignedDoctorId)
    || (actor.patientId != null && actor.patientId === row.patientId);
}

export async function canReadPrescription(referralId: string, actor: ActiveActor) {
  const [row] = await db.select().from(referrals).where(eq(referrals.id, referralId)).limit(1);
  return !!row && canReadReferralPrescription(row, actor);
}

export async function generatePrescriptionUrlForActor(referralId: string, actor: ActiveActor) {
  try {
    const [row] = await db.select().from(referrals).where(eq(referrals.id, referralId)).limit(1);
    if (!row) return { status: 404 as const, error: 'Referral not found.' };
    if (!canReadReferralPrescription(row, actor)) {
      return {
        status: 403 as const,
        error: 'Forbidden: Prescription image unlocks only after referral acceptance.',
      };
    }

    if (!row.prescriptionImagePath) return { status: 404 as const, error: 'No prescription attached.' };

    const tokenStorageRef = row.prescriptionImagePath.startsWith('db-inline:')
      ? 'db-inline'
      : row.prescriptionImagePath;
    const token = createSignedPrescriptionToken(row.id, tokenStorageRef, actor.userId, 900);
    return {
      status: 200 as const,
      url: `/api/v1/prescriptions/signed?token=${encodeURIComponent(token)}`,
      expiresInSeconds: 900,
    };
  } catch (error) {
    return sanitizeError('generatePrescriptionUrlForActor', error);
  }
}

export async function getInlinePrescriptionForReferral(
  referralId: string,
): Promise<{ contentType: string; buffer: Buffer } | null> {
  try {
    const [row] = await db
      .select({ prescriptionImagePath: referrals.prescriptionImagePath })
      .from(referrals)
      .where(eq(referrals.id, referralId))
      .limit(1);

    const raw = row?.prescriptionImagePath;
    if (!raw || !raw.startsWith('db-inline:')) {
      return null;
    }

    const withoutPrefix = raw.slice('db-inline:'.length);
    const colonIdx = withoutPrefix.indexOf(':');
    if (colonIdx <= 0) return null;

    const mimeType = withoutPrefix.slice(0, colonIdx);
    const allowedMime =
      mimeType === 'image/png' || mimeType === 'image/webp' || mimeType === 'image/jpeg'
        ? mimeType
        : 'image/jpeg';
    const base64Body = withoutPrefix.slice(colonIdx + 1);
    return {
      contentType: allowedMime,
      buffer: Buffer.from(base64Body, 'base64'),
    };
  } catch (error) {
    return sanitizeError('getInlinePrescriptionForReferral', error);
  }
}

async function savePrescriptionBase64(base64Data: string, mimeType: string): Promise<string> {
  const cleaned = base64Data.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
  const buffer = Buffer.from(cleaned, 'base64');
  if (buffer.byteLength > 5 * 1024 * 1024) {
    throw new Error('Prescription image exceeds 5 MB limit.');
  }

  const normalizedMime =
    mimeType === 'image/png' || mimeType === 'image/webp' ? mimeType : 'image/jpeg';

  // Vercel / serverless filesystems are ephemeral and read-only; persist inline in PostgreSQL
  if (process.env['VERCEL'] || process.env['PRESCRIPTION_STORAGE'] === 'db') {
    return `db-inline:${normalizedMime}:${cleaned}`;
  }

  try {
    await fs.mkdir(PRIVATE_PRESCRIPTION_DIR, { recursive: true });
    const ext = normalizedMime === 'image/png' ? 'png' : normalizedMime === 'image/webp' ? 'webp' : 'jpg';
    const filename = `${crypto.randomUUID()}.${ext}`;
    const fullPath = path.resolve(PRIVATE_PRESCRIPTION_DIR, filename);
    if (!fullPath.startsWith(PRIVATE_PRESCRIPTION_DIR + path.sep)) {
      throw new Error('Invalid prescription path.');
    }
    await fs.writeFile(fullPath, buffer);
    return filename;
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'EROFS' || code === 'EACCES' || code === 'EPERM') {
      return `db-inline:${normalizedMime}:${cleaned}`;
    }
    throw err;
  }
}

export async function createReferralWithBroadcast(
  input: {
    patientId?: string;
    newPatient?: {
      fullName: string;
      age: number;
      sex: 'MALE' | 'FEMALE' | 'OTHER';
      phone: string;
      city: string;
      abhaId?: string | null;
    };
    specialty: string;
    urgency: 'EMERGENCY' | 'URGENT' | 'ROUTINE';
    triageSummary: string;
    clinicalNotes: string;
    shortMessage?: string | null;
    prescriptionImageBase64?: string | null;
    prescriptionMimeType?: 'image/jpeg' | 'image/png' | 'image/webp' | null;
    targetCity: string;
    targetRadiusKm: number;
    broadcastMode: 'ALL_MATCHING' | 'WAVE_BASED' | 'MANUAL_POOL';
    waveSize: number;
    manualDoctorIds?: string[];
    timeoutSeconds?: number;
  },
  actor: ActiveActor,
) {
  try {
    if (!canRefer(actor)) {
      throw new ReferralAccessError(403, 'A verified doctor profile is required.');
    }

    const rules = await getSystemRules();
    let resolvedPatientId = input.patientId;

    if (resolvedPatientId) {
      const [patient] = await db
        .select({ id: patients.id })
        .from(patients)
        .where(and(
          eq(patients.id, resolvedPatientId),
          or(
            isNotNull(patients.userId),
            hasPatientRelationship(actor.doctorProfileId),
          ),
        ))
        .limit(1);
      if (!patient) throw new ReferralAccessError(404, 'Patient ID was not found.');
    }

    if (!resolvedPatientId && input.newPatient) {
      const [createdPat] = await db
        .insert(patients)
        .values({
          fullName: input.newPatient.fullName,
          age: input.newPatient.age,
          sex: input.newPatient.sex,
          phone: input.newPatient.phone,
          city: input.newPatient.city,
          abhaId: input.newPatient.abhaId || null,
        })
        .returning();
      resolvedPatientId = createdPat.id;
    }

    if (!resolvedPatientId) {
      throw new Error('Patient selection or new patient details required.');
    }

    let prescriptionPath: string | null = null;
    if (input.prescriptionImageBase64 && input.prescriptionMimeType) {
      prescriptionPath = await savePrescriptionBase64(
        input.prescriptionImageBase64,
        input.prescriptionMimeType,
      );
    }

    const defaultTimeoutSec =
      input.urgency === 'URGENT'
        ? rules.urgent_timeout_minutes * 60
        : rules.routine_timeout_minutes * 60;
    const effectiveTimeoutSec = input.timeoutSeconds ?? defaultTimeoutSec;
    const deadlineAt = new Date(Date.now() + effectiveTimeoutSec * 1000);
    const referralCode = `NHFR-2026-${Math.floor(10000 + Math.random() * 89999)}`;

    const isEmergency = input.urgency === 'EMERGENCY';

    // Find matching verified receiving doctors
    const allVerifiedDocs = await db
      .select({
        id: doctorProfiles.id,
        userId: doctorProfiles.userId,
        specialty: doctorProfiles.specialty,
        city: doctorProfiles.city,
        acceptingReferrals: doctorProfiles.acceptingReferrals,
      })
      .from(doctorProfiles)
      .innerJoin(userAccounts, eq(doctorProfiles.userId, userAccounts.id))
      .where(
        and(
          eq(userAccounts.isActive, true),
          eq(userAccounts.role, 'RECEIVING_DOCTOR'),
          eq(doctorProfiles.verificationStatus, 'VERIFIED'),
          eq(doctorProfiles.acceptingReferrals, true),
          ne(doctorProfiles.id, actor.doctorProfileId),
        ),
      );

    let matchingDoctors = allVerifiedDocs.filter(
      (d) => d.specialty.toLowerCase() === input.specialty.toLowerCase(),
    );

    if (input.targetCity !== 'All India' && input.targetRadiusKm < 500) {
      const cityMatched = matchingDoctors.filter(
        (d) => d.city.toLowerCase() === input.targetCity.toLowerCase(),
      );
      if (cityMatched.length > 0) matchingDoctors = cityMatched;
    }

    if (input.broadcastMode === 'MANUAL_POOL' && input.manualDoctorIds?.length) {
      const selected = new Set(input.manualDoctorIds);
      matchingDoctors = allVerifiedDocs.filter((d) => selected.has(d.id));
    }

    // For WAVE_BASED, dispatch first wave
    const initialWaveDocs =
      input.broadcastMode === 'WAVE_BASED'
        ? matchingDoctors.slice(0, input.waveSize)
        : matchingDoctors;

    const result = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(referrals)
        .values({
          referralCode,
          patientId: resolvedPatientId!,
          referringDoctorId: actor.doctorProfileId!,
          specialty: input.specialty,
          urgency: input.urgency,
          triageSummary: input.triageSummary,
          clinicalNotes: input.clinicalNotes,
          shortMessage: input.shortMessage || null,
          prescriptionImagePath: prescriptionPath,
          targetCity: input.targetCity,
          targetRadiusKm: input.targetRadiusKm,
          broadcastMode: input.broadcastMode,
          waveSize: input.waveSize,
          currentWave: 1,
          totalNotifiedCount: isEmergency ? 0 : initialWaveDocs.length,
          status: isEmergency ? 'EMERGENCY_BYPASS' : 'BROADCASTING',
          responseDeadlineAt: deadlineAt,
        })
        .returning();

      await tx.insert(consentRecords).values({
        patientId: resolvedPatientId!,
        referralId: created.id,
        consentGiven: true,
        scope: 'REFERRAL_AND_PRESCRIPTION_SHARING',
        capturedBy: actor.userId,
      });

      await tx.insert(referralEvents).values({
        referralId: created.id,
        actorId: actor.userId,
        actorRole: actor.role,
        eventType: isEmergency ? 'EMERGENCY_LOGGED' : 'CREATED',
        metadata: {
          specialty: input.specialty,
          urgency: input.urgency,
          broadcastMode: input.broadcastMode,
          emergencyBypass: isEmergency,
        },
      });

      if (!isEmergency && initialWaveDocs.length > 0) {
        await tx.insert(referralOffers).values(
          initialWaveDocs.map((d) => ({
            referralId: created.id,
            targetDoctorId: d.id,
            waveNumber: 1,
            status: 'PENDING',
          })),
        );

        await tx.insert(referralEvents).values({
          referralId: created.id,
          actorId: actor.userId,
          actorRole: actor.role,
          eventType: 'WAVE_DISPATCHED',
          metadata: { waveNumber: 1, notifiedCount: initialWaveDocs.length },
        });

        await tx.insert(notifications).values(
          initialWaveDocs.map((d) => ({
            userId: d.userId,
            referralId: created.id,
            channel: 'IN_APP',
            title: `New ${input.urgency} ${input.specialty} Referral`,
            body: `${created.referralCode}: ${input.triageSummary}`,
          })),
        );
      }

      return created;
    });

    return buildReferralSummary(result, actor);
  } catch (error) {
    return sanitizeError('createReferralWithBroadcast', error);
  }
}

export async function getProviderPool(actor: ActiveActor): Promise<{
  acceptingReferrals: boolean;
  specialty: string;
  offers: ProviderOfferItem[];
}> {
  try {
    if (!actor.doctorProfileId) {
      return { acceptingReferrals: false, specialty: '', offers: [] };
    }

    const [docRow] = await db
      .select()
      .from(doctorProfiles)
      .where(eq(doctorProfiles.id, actor.doctorProfileId))
      .limit(1);

    const rows = await db
      .select({
        offerId: referralOffers.id,
        referralId: referrals.id,
        referralCode: referrals.referralCode,
        offerStatus: referralOffers.status,
        waveNumber: referralOffers.waveNumber,
        specialty: referrals.specialty,
        urgency: referrals.urgency,
        triageSummary: referrals.triageSummary,
        targetCity: referrals.targetCity,
        responseDeadlineAt: referrals.responseDeadlineAt,
        prescriptionImagePath: referrals.prescriptionImagePath,
        shortMessage: referrals.shortMessage,
        patientAge: patients.age,
        patientSex: patients.sex,
        patientCity: patients.city,
        referringFacility: facilities.name,
        createdAt: referrals.createdAt,
        referralStatus: referrals.status,
      })
      .from(referralOffers)
      .innerJoin(referrals, eq(referralOffers.referralId, referrals.id))
      .innerJoin(patients, eq(referrals.patientId, patients.id))
      .innerJoin(doctorProfiles, eq(referrals.referringDoctorId, doctorProfiles.id))
      .innerJoin(facilities, eq(doctorProfiles.facilityId, facilities.id))
      .where(
        and(
          eq(referralOffers.targetDoctorId, actor.doctorProfileId),
          inArray(referralOffers.status, ['PENDING', 'VIEWED', 'INFO_REQUESTED']),
          eq(referrals.status, 'BROADCASTING'),
          gt(referrals.responseDeadlineAt, new Date()),
        ),
      );

    // Sort by URGENT first, then soonest response_deadline_at
    const sorted = rows.sort((a, b) => {
      if (a.urgency !== b.urgency) {
        if (a.urgency === 'URGENT') return -1;
        if (b.urgency === 'URGENT') return 1;
      }
      return a.responseDeadlineAt.getTime() - b.responseDeadlineAt.getTime();
    });

    return {
      acceptingReferrals: docRow?.acceptingReferrals ?? true,
      specialty: docRow?.specialty ?? '',
      offers: sorted.map((r) => ({
        offerId: r.offerId,
        referralId: r.referralId,
        referralCode: r.referralCode,
        offerStatus: r.offerStatus as ProviderOfferItem['offerStatus'],
        waveNumber: r.waveNumber,
        specialty: r.specialty,
        urgency: r.urgency as ProviderOfferItem['urgency'],
        triageSummary: r.triageSummary,
        targetCity: r.targetCity,
        responseDeadlineAt: r.responseDeadlineAt.toISOString(),
        hasPrescription: Boolean(r.prescriptionImagePath),
        hasShortMessage: Boolean(r.shortMessage && r.shortMessage.trim().length > 0),
        patientAge: r.patientAge,
        patientSex: r.patientSex,
        patientCity: r.patientCity,
        referringFacility: r.referringFacility,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    return sanitizeError('getProviderPool', error);
  }
}

export async function toggleProviderAvailability(actor: ActiveActor, accepting: boolean) {
  try {
    if (!actor.doctorProfileId) throw new Error('Doctor profile required.');
    await db
      .update(doctorProfiles)
      .set({ acceptingReferrals: accepting })
      .where(eq(doctorProfiles.id, actor.doctorProfileId));
    return { acceptingReferrals: accepting };
  } catch (error) {
    return sanitizeError('toggleProviderAvailability', error);
  }
}

// ATOMIC FIRST-TO-ACCEPT TRANSACTION
export async function acceptReferralOfferAtomic(referralId: string, actor: ActiveActor) {
  try {
    if (!actor.doctorProfileId) {
      return { ok: false as const, status: 403 as const, reason: 'DOCTOR_PROFILE_REQUIRED' };
    }

    const doctorId = actor.doctorProfileId;

    const txResult = await db.transaction(async (tx) => {
      const [doc] = await tx
        .select()
        .from(doctorProfiles)
        .where(
          and(
            eq(doctorProfiles.id, doctorId),
            eq(doctorProfiles.verificationStatus, 'VERIFIED'),
          ),
        )
        .limit(1);

      if (!doc) {
        return { ok: false as const, reason: 'DOCTOR_NOT_VERIFIED' };
      }

      // Lock in the same order as decline and info requests. Read the offer
      // after taking the lock so a concurrent decline cannot be missed.
      const [openReferral] = await tx
        .select({ id: referrals.id })
        .from(referrals)
        .where(and(eq(referrals.id, referralId), eq(referrals.status, 'BROADCASTING')))
        .for('update');
      if (!openReferral) {
        return { ok: false as const, reason: 'ALREADY_CLAIMED_OR_EXPIRED' };
      }

      const now = new Date();
      const activeOffer = tx.select({ id: referralOffers.id }).from(referralOffers).where(and(
        eq(referralOffers.referralId, referralId),
        eq(referralOffers.targetDoctorId, doctorId),
        inArray(referralOffers.status, activeOfferStatuses),
      ));

      // Check the targeted offer on the assignment UPDATE to prevent double-booking.
      const updatedRows = await tx
        .update(referrals)
        .set({
          status: 'ACCEPTED',
          assignedDoctorId: doctorId,
          acceptedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(
          eq(referrals.id, referralId),
          eq(referrals.status, 'BROADCASTING'),
          gt(referrals.responseDeadlineAt, now),
          exists(activeOffer),
        ))
        .returning();

      if (updatedRows.length === 0) {
        return { ok: false as const, reason: 'ALREADY_CLAIMED_OR_EXPIRED' };
      }

      const claimed = updatedRows[0];

      // Mark winning offer ACCEPTED
      await tx
        .update(referralOffers)
        .set({ status: 'ACCEPTED', respondedAt: new Date() })
        .where(
          and(
            eq(referralOffers.referralId, referralId),
            eq(referralOffers.targetDoctorId, doctorId),
          ),
        );

      // Bulk-expire all other non-declined offers
      await tx
        .update(referralOffers)
        .set({ status: 'EXPIRED_CLAIMED', respondedAt: new Date() })
        .where(
          and(
            eq(referralOffers.referralId, referralId),
            ne(referralOffers.targetDoctorId, doctorId),
            inArray(referralOffers.status, ['PENDING', 'VIEWED', 'INFO_REQUESTED']),
          ),
        );

      await tx.insert(referralEvents).values({
        referralId,
        actorId: actor.userId,
        actorRole: actor.role,
        eventType: 'ACCEPTED',
        metadata: { doctorId, doctorName: actor.fullName },
      });

      const [refDoc] = await tx
        .select({ userId: doctorProfiles.userId })
        .from(doctorProfiles)
        .where(eq(doctorProfiles.id, claimed.referringDoctorId))
        .limit(1);

      const [pat] = await tx
        .select({ userId: patients.userId })
        .from(patients)
        .where(eq(patients.id, claimed.patientId))
        .limit(1);

      const notifBatch: (typeof notifications.$inferInsert)[] = [];
      if (refDoc?.userId) {
        notifBatch.push({
          userId: refDoc.userId,
          referralId: claimed.id,
          channel: 'IN_APP',
          title: 'Referral Claimed',
          body: `${actor.fullName} accepted referral ${claimed.referralCode}.`,
        });
      }
      if (pat?.userId) {
        notifBatch.push({
          userId: pat.userId,
          referralId: claimed.id,
          channel: 'IN_APP',
          title: 'Specialist Confirmed',
          body: `${actor.fullName} has confirmed your referral ${claimed.referralCode}.`,
        });
      }
      if (notifBatch.length > 0) {
        await tx.insert(notifications).values(notifBatch);
      }

      return { ok: true as const, referral: claimed };
    });

    if (!txResult.ok) {
      return { ok: false as const, status: 409 as const, reason: txResult.reason };
    }

    const hydrated = await buildReferralSummary(txResult.referral, actor);
    return { ok: true as const, status: 200 as const, referral: hydrated };
  } catch (error) {
    return sanitizeError('acceptReferralOfferAtomic', error);
  }
}

export async function declineOffer(referralId: string, reason: string, actor: ActiveActor) {
  try {
    if (!actor.doctorProfileId) throw new Error('Doctor profile required.');
    const doctorId = actor.doctorProfileId;

    return await db.transaction(async (tx) => {
      const [openReferral] = await tx
        .select({ id: referrals.id })
        .from(referrals)
        .where(and(
          eq(referrals.id, referralId),
          eq(referrals.status, 'BROADCASTING'),
          gt(referrals.responseDeadlineAt, new Date()),
        ))
        .for('update');
      if (!openReferral) throw new ReferralAccessError(409, 'This referral is no longer open.');

      const [offer] = await tx
        .update(referralOffers)
        .set({ status: 'DECLINED', declineReason: reason, respondedAt: new Date() })
        .where(
          and(
            eq(referralOffers.referralId, referralId),
            eq(referralOffers.targetDoctorId, doctorId),
            inArray(referralOffers.status, activeOfferStatuses),
          ),
        )
        .returning({ id: referralOffers.id });
      if (!offer) throw new ReferralAccessError(403, 'No active offer is assigned to you.');

      await tx.insert(referralEvents).values({
        referralId,
        actorId: actor.userId,
        actorRole: actor.role,
        eventType: 'DECLINED',
        metadata: { doctorName: actor.fullName, reason },
      });

      const allOffers = await tx
        .select()
        .from(referralOffers)
        .where(eq(referralOffers.referralId, referralId));

      const allDeclined =
        allOffers.length > 0 && allOffers.every((o) => o.status === 'DECLINED');

      let transitionedToPatientChoice = false;
      if (allDeclined) {
        const updated = await tx
          .update(referrals)
          .set({ status: 'PATIENT_CHOICE_OPEN', updatedAt: new Date() })
          .where(and(eq(referrals.id, referralId), eq(referrals.status, 'BROADCASTING')))
          .returning();

        if (updated.length > 0) {
          transitionedToPatientChoice = true;
          const ref = updated[0];
          await tx.insert(referralEvents).values({
            referralId,
            actorId: actor.userId,
            actorRole: 'SYSTEM',
            eventType: 'PATIENT_FALLBACK_UNLOCKED',
            metadata: { reason: '100% of notified doctors declined' },
          });

          const [pat] = await tx
            .select({ userId: patients.userId })
            .from(patients)
            .where(eq(patients.id, ref.patientId))
            .limit(1);

          if (pat?.userId) {
            await tx.insert(notifications).values({
              userId: pat.userId,
              referralId: ref.id,
              channel: 'IN_APP',
              title: 'Choose Your Own Specialist',
              body: `No doctor was available in the broadcast pool for ${ref.referralCode}. You can now select any verified doctor directly.`,
            });
          }
        }
      }

      return { ok: true, transitionedToPatientChoice };
    });
  } catch (error) {
    return sanitizeError('declineOffer', error);
  }
}

export async function requestOfferInfo(referralId: string, note: string, actor: ActiveActor) {
  try {
    if (!actor.doctorProfileId) throw new Error('Doctor profile required.');

    await db.transaction(async (tx) => {
      const [openReferral] = await tx
        .select({ id: referrals.id })
        .from(referrals)
        .where(and(
          eq(referrals.id, referralId),
          eq(referrals.status, 'BROADCASTING'),
          gt(referrals.responseDeadlineAt, new Date()),
        ))
        .for('update');
      if (!openReferral) throw new ReferralAccessError(409, 'This referral is no longer open.');

      const [offer] = await tx
        .update(referralOffers)
        .set({ status: 'INFO_REQUESTED', infoRequestNote: note, respondedAt: new Date() })
        .where(
          and(
            eq(referralOffers.referralId, referralId),
            eq(referralOffers.targetDoctorId, actor.doctorProfileId!),
            inArray(referralOffers.status, activeOfferStatuses),
          ),
        )
        .returning({ id: referralOffers.id });
      if (!offer) throw new ReferralAccessError(403, 'No active offer is assigned to you.');

      await tx.insert(referralEvents).values({
        referralId,
        actorId: actor.userId,
        actorRole: actor.role,
        eventType: 'INFO_REQUESTED',
        metadata: { doctorName: actor.fullName, note },
      });

      const [ref] = await tx
        .select()
        .from(referrals)
        .where(eq(referrals.id, referralId))
        .limit(1);

      if (ref) {
        const [refDoc] = await tx
          .select({ userId: doctorProfiles.userId })
          .from(doctorProfiles)
          .where(eq(doctorProfiles.id, ref.referringDoctorId))
          .limit(1);
        if (refDoc?.userId) {
          await tx.insert(notifications).values({
            userId: refDoc.userId,
            referralId: ref.id,
            channel: 'IN_APP',
            title: 'Info Requested on Referral',
            body: `${actor.fullName} requested clarification on ${ref.referralCode}: "${note}"`,
          });
        }
      }
    });

    return { ok: true };
  } catch (error) {
    return sanitizeError('requestOfferInfo', error);
  }
}

export async function patientSelectDoctor(
  referralId: string,
  chosenDoctorId: string,
  actor: ActiveActor,
) {
  try {
    if (actor.role !== 'PLATFORM_ADMIN' && (actor.role !== 'PATIENT' || !actor.patientId)) {
      throw new ReferralAccessError(403, 'No patient profile is linked to this account.');
    }
    const txResult = await db.transaction(async (tx) => {
      const [doc] = await tx
        .select({
          id: doctorProfiles.id,
          userId: doctorProfiles.userId,
          fullName: userAccounts.fullName,
        })
        .from(doctorProfiles)
        .innerJoin(userAccounts, eq(doctorProfiles.userId, userAccounts.id))
        .where(
          and(
            eq(doctorProfiles.id, chosenDoctorId),
            eq(userAccounts.role, 'RECEIVING_DOCTOR'),
            eq(userAccounts.isActive, true),
            eq(doctorProfiles.verificationStatus, 'VERIFIED'),
          ),
        )
        .limit(1);

      if (!doc) return { ok: false as const, error: 'Selected doctor is not verified.' };

      const updated = await tx
        .update(referrals)
        .set({
          status: 'PATIENT_SELECTED',
          assignedDoctorId: chosenDoctorId,
          acceptedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(
          eq(referrals.id, referralId),
          eq(referrals.status, 'PATIENT_CHOICE_OPEN'),
          ne(referrals.referringDoctorId, chosenDoctorId),
          actor.role === 'PLATFORM_ADMIN' ? undefined : eq(referrals.patientId, actor.patientId!),
        ))
        .returning();

      if (updated.length === 0) {
        return { ok: false as const, error: 'Referral is no longer open for patient selection.' };
      }

      const ref = updated[0];

      await tx.insert(referralEvents).values({
        referralId,
        actorId: actor.userId,
        actorRole: actor.role,
        eventType: 'PATIENT_SELECTED_DOCTOR',
        metadata: { chosenDoctorId, doctorName: doc.fullName },
      });

      const [refDoc] = await tx
        .select({ userId: doctorProfiles.userId })
        .from(doctorProfiles)
        .where(eq(doctorProfiles.id, ref.referringDoctorId))
        .limit(1);

      const notifRows: (typeof notifications.$inferInsert)[] = [
        {
          userId: doc.userId,
          referralId: ref.id,
          channel: 'IN_APP',
          title: 'Patient Selected You Directly',
          body: `Patient selected you for referral ${ref.referralCode}. Clinical notes and prescription unlocked.`,
        },
      ];
      if (refDoc?.userId) {
        notifRows.push({
          userId: refDoc.userId,
          referralId: ref.id,
          channel: 'IN_APP',
          title: 'Patient Selected Specialist',
          body: `Patient selected ${doc.fullName} via fallback directory for ${ref.referralCode}.`,
        });
      }
      await tx.insert(notifications).values(notifRows);

      return { ok: true as const, referral: ref };
    });

    if (!txResult.ok) return txResult;
    return { ok: true as const, referral: await buildReferralSummary(txResult.referral, actor) };
  } catch (error) {
    return sanitizeError('patientSelectDoctor', error);
  }
}

export async function advanceClosedLoopStatus(
  referralId: string,
  nextStatus: 'ATTENDED' | 'CLOSED' | 'CANCELLED',
  closureSummary: string | null | undefined,
  actor: ActiveActor,
) {
  try {
    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(referrals)
        .where(eq(referrals.id, referralId))
        .for('update');

      if (!existing) throw new ReferralAccessError(404, 'Referral not found.');
      const canUpdate = actor.role === 'PLATFORM_ADMIN' ||
        (nextStatus === 'CANCELLED'
          ? canRefer(actor) && actor.doctorProfileId === existing.referringDoctorId
          : actor.role === 'RECEIVING_DOCTOR' && actor.doctorProfileId != null && actor.doctorProfileId === existing.assignedDoctorId);
      if (!canUpdate) throw new ReferralAccessError(403, 'This account cannot update the referral.');
      const confirmed = ['ACCEPTED', 'PATIENT_SELECTED'].includes(existing.status);
      const allowed = nextStatus === 'ATTENDED' ? confirmed :
        nextStatus === 'CLOSED' ? confirmed || existing.status === 'ATTENDED' :
          ['BROADCASTING', 'PATIENT_CHOICE_OPEN', 'ACCEPTED', 'PATIENT_SELECTED'].includes(existing.status);
      if (!allowed) throw new ReferralAccessError(409, 'That status change is unavailable.');

      const patch: Partial<typeof referrals.$inferInsert> = {
        status: nextStatus,
        updatedAt: new Date(),
      };
      if (nextStatus === 'ATTENDED') patch.attendedAt = new Date();
      if (nextStatus === 'CLOSED') {
        patch.closedAt = new Date();
        patch.attendedAt = existing.attendedAt ?? new Date();
        patch.closureSummary = closureSummary || 'Consultation completed and closed.';
      }

      const [row] = await tx
        .update(referrals)
        .set(patch)
        .where(and(eq(referrals.id, referralId), eq(referrals.status, existing.status)))
        .returning();
      if (!row) throw new ReferralAccessError(409, 'This referral changed. Refresh and try again.');

      await tx.insert(referralEvents).values({
        referralId,
        actorId: actor.userId,
        actorRole: actor.role,
        eventType: nextStatus,
        metadata: {
          status: nextStatus,
          closureSummary: patch.closureSummary ?? null,
        },
      });

      const [refDoc] = await tx
        .select({ userId: doctorProfiles.userId })
        .from(doctorProfiles)
        .where(eq(doctorProfiles.id, row.referringDoctorId))
        .limit(1);
      const [pat] = await tx
        .select({ userId: patients.userId })
        .from(patients)
        .where(eq(patients.id, row.patientId))
        .limit(1);

      const notifList: (typeof notifications.$inferInsert)[] = [];
      const msg = nextStatus === 'ATTENDED'
        ? `Patient checked in for ${row.referralCode}.`
        : nextStatus === 'CANCELLED'
          ? `Referral ${row.referralCode} was cancelled.`
          : `Referral ${row.referralCode} closed with specialist summary.`;
      if (refDoc?.userId) {
        notifList.push({
          userId: refDoc.userId,
          referralId: row.id,
          channel: 'IN_APP',
          title: `Referral ${nextStatus === 'ATTENDED' ? 'Attended' : nextStatus === 'CANCELLED' ? 'Cancelled' : 'Closed'}`,
          body: msg,
        });
      }
      if (pat?.userId) {
        notifList.push({
          userId: pat.userId,
          referralId: row.id,
          channel: 'IN_APP',
          title: `Referral ${nextStatus === 'ATTENDED' ? 'Visit Recorded' : nextStatus === 'CANCELLED' ? 'Cancelled' : 'Completed'}`,
          body: msg,
        });
      }
      if (notifList.length > 0) await tx.insert(notifications).values(notifList);

      return row;
    });

    return buildReferralSummary(updated, actor);
  } catch (error) {
    return sanitizeError('advanceClosedLoopStatus', error);
  }
}

export async function triggerPatientChoiceFallbackNow(referralId: string, actor: ActiveActor) {
  try {
    if (actor.role !== 'PLATFORM_ADMIN' && !canRefer(actor)) {
      throw new ReferralAccessError(403, 'This account cannot change the referral.');
    }
    const updated = await db.transaction(async (tx) => {
      const rows = await tx
        .update(referrals)
        .set({
          status: 'PATIENT_CHOICE_OPEN',
          responseDeadlineAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(
          eq(referrals.id, referralId),
          eq(referrals.status, 'BROADCASTING'),
          actor.role === 'PLATFORM_ADMIN' ? undefined : eq(referrals.referringDoctorId, actor.doctorProfileId!),
        ))
        .returning();

      if (rows.length === 0) return null;
      const ref = rows[0];

      await tx
        .update(referralOffers)
        .set({ status: 'TIMED_OUT', respondedAt: new Date() })
        .where(
          and(
            eq(referralOffers.referralId, referralId),
            inArray(referralOffers.status, ['PENDING', 'VIEWED', 'INFO_REQUESTED']),
          ),
        );

      await tx.insert(referralEvents).values({
        referralId,
        actorId: actor.userId,
        actorRole: actor.role,
        eventType: 'PATIENT_FALLBACK_UNLOCKED',
        metadata: { reason: 'Broadcast timer expired with zero acceptances' },
      });

      const [pat] = await tx
        .select({ userId: patients.userId })
        .from(patients)
        .where(eq(patients.id, ref.patientId))
        .limit(1);

      if (pat?.userId) {
        await tx.insert(notifications).values({
          userId: pat.userId,
          referralId: ref.id,
          channel: 'IN_APP',
          title: 'Choose Your Preferred Doctor',
          body: `Your referral ${ref.referralCode} is now open for direct specialist selection.`,
        });
      }

      return ref;
    });

    if (!updated) return null;
    return buildReferralSummary(updated, actor);
  } catch (error) {
    return sanitizeError('triggerPatientChoiceFallbackNow', error);
  }
}

export const EMERGENCY_ADMIN_ALERT_MINUTES = 30;
export const REGULAR_ADMIN_ALERT_MINUTES = 180;

const unassignedStatuses = ['BROADCASTING', 'PATIENT_CHOICE_OPEN', 'EMERGENCY_BYPASS'];
const nonAssignableStatuses = ['ATTENDED', 'CLOSED', 'CANCELLED'];

const eligibleReceivingDoctor = and(
  eq(userAccounts.role, 'RECEIVING_DOCTOR'),
  eq(userAccounts.isActive, true),
  eq(doctorProfiles.verificationStatus, 'VERIFIED'),
  eq(facilities.verificationStatus, 'VERIFIED'),
);

function getAdminAlertThresholdMinutes(urgency: string): number {
  return urgency === 'EMERGENCY'
    ? EMERGENCY_ADMIN_ALERT_MINUTES
    : REGULAR_ADMIN_ALERT_MINUTES;
}

export async function runEscalationTick(): Promise<{
  expiredCount: number;
  escalatedWaves: number;
  adminAlertsSent: number;
}> {
  try {
    const now = new Date();
    const expiredRefs = await db
      .select()
      .from(referrals)
      .where(and(eq(referrals.status, 'BROADCASTING'), lte(referrals.responseDeadlineAt, now)));

    let expiredCount = 0;
    for (const ref of expiredRefs) {
      await db.transaction(async (tx) => {
        const res = await tx
          .update(referrals)
          .set({ status: 'PATIENT_CHOICE_OPEN', updatedAt: now })
          .where(and(eq(referrals.id, ref.id), eq(referrals.status, 'BROADCASTING')))
          .returning();

        if (res.length > 0) {
          expiredCount++;
          await tx
            .update(referralOffers)
            .set({ status: 'TIMED_OUT', respondedAt: now })
            .where(
              and(
                eq(referralOffers.referralId, ref.id),
                inArray(referralOffers.status, ['PENDING', 'VIEWED', 'INFO_REQUESTED']),
              ),
            );
          await tx.insert(referralEvents).values({
            referralId: ref.id,
            actorId: ref.referringDoctorId,
            actorRole: 'SYSTEM',
            eventType: 'PATIENT_FALLBACK_UNLOCKED',
            metadata: { reason: 'Response deadline elapsed' },
          });
        }
      });
    }

    // Filter by the earliest possible SLA before acquiring any row locks.
    const dueRefs = await db
      .select({ id: referrals.id })
      .from(referrals)
      .where(and(
        isNull(referrals.assignedDoctorId),
        inArray(referrals.status, unassignedStatuses),
        or(
          and(eq(referrals.urgency, 'EMERGENCY'), lte(referrals.createdAt, new Date(now.getTime() - EMERGENCY_ADMIN_ALERT_MINUTES * 60_000))),
          and(ne(referrals.urgency, 'EMERGENCY'), lte(referrals.createdAt, new Date(now.getTime() - REGULAR_ADMIN_ALERT_MINUTES * 60_000))),
        ),
        notExists(db.select({ id: referralEvents.id }).from(referralEvents).where(and(
          eq(referralEvents.referralId, referrals.id),
          eq(referralEvents.eventType, 'ADMIN_UNACCEPTED_ALERT'),
        ))),
      ));

    let adminAlertsSent = 0;
    if (dueRefs.length > 0) {
      const adminUsers = await db.select({ id: userAccounts.id }).from(userAccounts)
        .where(and(eq(userAccounts.role, 'PLATFORM_ADMIN'), eq(userAccounts.isActive, true)));

      for (const { id } of dueRefs) {
        const sent = await db.transaction(async (tx) => {
          // Serialize the duplicate check with concurrent ticks and assignments.
          const [ref] = await tx.select().from(referrals)
            .where(and(
              eq(referrals.id, id),
              isNull(referrals.assignedDoctorId),
              inArray(referrals.status, unassignedStatuses),
            ))
            .for('update');
          if (!ref) return false;

          const [existingAlert] = await tx.select({ id: referralEvents.id }).from(referralEvents)
            .where(and(eq(referralEvents.referralId, id), eq(referralEvents.eventType, 'ADMIN_UNACCEPTED_ALERT')))
            .limit(1);
          if (existingAlert) return false;

          const thresholdMinutes = getAdminAlertThresholdMinutes(ref.urgency);
          const elapsedMinutes = Math.floor((now.getTime() - ref.createdAt.getTime()) / 60_000);
          if (elapsedMinutes < thresholdMinutes) return false;

          await tx.insert(referralEvents).values({
            referralId: id,
            actorId: ref.referringDoctorId,
            actorRole: 'SYSTEM',
            eventType: 'ADMIN_UNACCEPTED_ALERT',
            metadata: { urgency: ref.urgency, thresholdMinutes, elapsedMinutes },
          });

          if (adminUsers.length > 0) {
            const isEmergency = ref.urgency === 'EMERGENCY';
            await tx.insert(notifications).values(adminUsers.map((admin) => ({
              userId: admin.id,
              referralId: id,
              channel: 'IN_APP',
              title: isEmergency ? 'Emergency referral unassigned' : 'Referral unassigned',
              body: `Referral ${ref.referralCode} has been unassigned for ${elapsedMinutes} minutes. Review it in Assignments.`,
            })));
          }
          return true;
        });
        if (sent) adminAlertsSent++;
      }
    }

    return { expiredCount, escalatedWaves: 0, adminAlertsSent };
  } catch (error) {
    console.error('Escalation tick error:', error);
    return { expiredCount: 0, escalatedWaves: 0, adminAlertsSent: 0 };
  }
}

export async function getAdminReferralsWithAlerts(actor: ActiveActor) {
  if (actor.role !== 'PLATFORM_ADMIN') throw new ReferralAccessError(403, 'Admin access required.');
  try {
    const nowMs = Date.now();
    const rows = await db.select().from(referrals).orderBy(desc(referrals.createdAt)).limit(100);
    const enriched = await Promise.all(
      rows.map(async (r) => {
        const summary = await buildReferralSummary(r, actor);
        const thresholdMinutes = getAdminAlertThresholdMinutes(r.urgency);
        const elapsedMinutes = Math.max(
          0,
          Math.floor((nowMs - new Date(r.createdAt).getTime()) / 60_000),
        );
        const isUnassignedActive = !r.assignedDoctorId && unassignedStatuses.includes(r.status);
        const isOverdueForAdminAlert = isUnassignedActive && elapsedMinutes >= thresholdMinutes;
        return {
          ...summary,
          slaThresholdMinutes: thresholdMinutes,
          elapsedMinutes,
          isUnassignedActive,
          isOverdueForAdminAlert,
        };
      }),
    );

    enriched.sort((a, b) => {
      if (a.isOverdueForAdminAlert !== b.isOverdueForAdminAlert) {
        return a.isOverdueForAdminAlert ? -1 : 1;
      }
      if (a.isOverdueForAdminAlert && b.isOverdueForAdminAlert) {
        if (a.urgency === 'EMERGENCY' && b.urgency !== 'EMERGENCY') return -1;
        if (a.urgency !== 'EMERGENCY' && b.urgency === 'EMERGENCY') return 1;
        return b.elapsedMinutes - a.elapsedMinutes;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return enriched;
  } catch (error) {
    return sanitizeError('getAdminReferralsWithAlerts', error);
  }
}

export async function adminAssignDoctor(
  referralId: string,
  chosenDoctorId: string,
  note: string,
  actor: ActiveActor,
) {
  if (actor.role !== 'PLATFORM_ADMIN') throw new ReferralAccessError(403, 'Admin access required.');
  try {
    const txResult = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(referrals)
        .where(eq(referrals.id, referralId))
        .for('update');

      if (!existing) throw new ReferralAccessError(404, 'Referral not found.');
      if (existing.referringDoctorId === chosenDoctorId) {
        throw new ReferralAccessError(409, 'Select a doctor other than the referring doctor.');
      }
      if (nonAssignableStatuses.includes(existing.status)) {
        throw new ReferralAccessError(409, 'Attended, closed or cancelled referrals cannot be reassigned.');
      }

      const [doc] = await tx
        .select({
          id: doctorProfiles.id,
          userId: doctorProfiles.userId,
          fullName: userAccounts.fullName,
        })
        .from(doctorProfiles)
        .innerJoin(userAccounts, eq(doctorProfiles.userId, userAccounts.id))
        .innerJoin(facilities, eq(doctorProfiles.facilityId, facilities.id))
        .where(and(eq(doctorProfiles.id, chosenDoctorId), eligibleReceivingDoctor))
        .for('share');

      if (!doc) throw new ReferralAccessError(409, 'Select an active, verified receiving doctor.');
      if (existing.assignedDoctorId === chosenDoctorId) return existing;

      const now = new Date();
      const [updated] = await tx
        .update(referrals)
        .set({
          status: 'ACCEPTED',
          assignedDoctorId: chosenDoctorId,
          acceptedAt: now,
          updatedAt: now,
        })
        .where(eq(referrals.id, referralId))
        .returning();

      await tx
        .update(referralOffers)
        .set({ status: 'EXPIRED_CLAIMED', respondedAt: now })
        .where(
          and(
            eq(referralOffers.referralId, referralId),
            inArray(referralOffers.status, ['PENDING', 'VIEWED', 'INFO_REQUESTED']),
          ),
        );

      await tx.insert(referralEvents).values({
        referralId,
        actorId: actor.userId,
        actorRole: actor.role,
        eventType: 'ADMIN_MANUAL_ASSIGNED',
        metadata: {
          chosenDoctorId,
          doctorName: doc.fullName,
          previousStatus: existing.status,
          previousDoctorId: existing.assignedDoctorId,
          note: note || 'Manually assigned by NHRF admin.',
        },
      });

      const [refDoc] = await tx
        .select({ userId: doctorProfiles.userId })
        .from(doctorProfiles)
        .where(eq(doctorProfiles.id, existing.referringDoctorId))
        .limit(1);
      const [pat] = await tx
        .select({ userId: patients.userId })
        .from(patients)
        .where(eq(patients.id, existing.patientId))
        .limit(1);

      const notifRows: (typeof notifications.$inferInsert)[] = [
        {
          userId: doc.userId,
          referralId: updated.id,
          channel: 'IN_APP',
          title: 'Admin Assigned Referral',
          body: `NHRF Admin assigned referral ${updated.referralCode} (${updated.specialty}) to you.${note ? ` Note: ${note}` : ''} Clinical notes and prescription unlocked.`,
        },
      ];
      if (refDoc?.userId) {
        notifRows.push({
          userId: refDoc.userId,
          referralId: updated.id,
          channel: 'IN_APP',
          title: 'Referral Manually Assigned',
          body: `NHRF Admin assigned ${updated.referralCode} to ${doc.fullName}.`,
        });
      }
      if (pat?.userId) {
        notifRows.push({
          userId: pat.userId,
          referralId: updated.id,
          channel: 'IN_APP',
          title: 'Specialist Assigned to Your Referral',
          body: `${doc.fullName} has been assigned to your referral ${updated.referralCode} by NHRF Admin.`,
        });
      }
      await tx.insert(notifications).values(notifRows);

      return updated;
    });

    return { referral: await buildReferralSummary(txResult, actor) };
  } catch (error) {
    return sanitizeError('adminAssignDoctor', error);
  }
}

export async function getAdminVerifications() {
  try {
    const docs = await db
      .select({
        doctorId: doctorProfiles.id,
        fullName: userAccounts.fullName,
        role: userAccounts.role,
        email: userAccounts.email,
        phone: userAccounts.phone,
        registrationNumber: doctorProfiles.registrationNumber,
        specialty: doctorProfiles.specialty,
        subSpecialty: doctorProfiles.subSpecialty,
        experienceYears: doctorProfiles.experienceYears,
        city: doctorProfiles.city,
        verificationStatus: doctorProfiles.verificationStatus,
        facilityId: facilities.id,
        facilityName: facilities.name,
        facilityVerificationStatus: facilities.verificationStatus,
        createdAt: doctorProfiles.createdAt,
      })
      .from(doctorProfiles)
      .innerJoin(userAccounts, eq(doctorProfiles.userId, userAccounts.id))
      .innerJoin(facilities, eq(doctorProfiles.facilityId, facilities.id))
      .orderBy(desc(doctorProfiles.createdAt));

    const evidenceRows = await db.select().from(credentialEvidence);
    const evidenceByDoc = Object.fromEntries(
      evidenceRows.filter((e) => e.doctorId).map((e) => [e.doctorId!, e]),
    );

    return docs.map((d) => ({
      ...d,
      createdAt: d.createdAt.toISOString(),
      evidence: evidenceByDoc[d.doctorId] ?? null,
    }));
  } catch (error) {
    return sanitizeError('getAdminVerifications', error);
  }
}

export async function getAdminFacilities() {
  try {
    return await db
      .select({
        id: facilities.id,
        name: facilities.name,
        type: facilities.type,
        city: facilities.city,
        state: facilities.state,
        verificationStatus: facilities.verificationStatus,
      })
      .from(facilities)
      .orderBy(asc(facilities.name));
  } catch (error) {
    return sanitizeError('getAdminFacilities', error);
  }
}

export async function createDoctorByAdmin(
  input: {
    fullName: string;
    email: string;
    phone: string;
    role: 'RECEIVING_DOCTOR' | 'REFERRING_DOCTOR';
    facilityId: string;
    registrationNumber: string;
    specialty: string;
    subSpecialty: string;
    experienceYears: number;
    consultationFeeInr: number;
    city: string;
    acceptingReferrals: boolean;
    verificationStatus: 'VERIFIED' | 'PENDING';
    credentialDocumentType?: string | null;
  },
  actor: ActiveActor,
) {
  try {
    const normalizedEmail = input.email.trim().toLowerCase();
    const normalizedReg = input.registrationNumber.trim().toUpperCase();

    const [existingEmail, existingReg, facRows] = await Promise.all([
      db
        .select({ id: userAccounts.id })
        .from(userAccounts)
        .where(eq(userAccounts.email, normalizedEmail))
        .limit(1),
      db
        .select({ id: doctorProfiles.id })
        .from(doctorProfiles)
        .where(eq(doctorProfiles.registrationNumber, normalizedReg))
        .limit(1),
      db
        .select({
          id: facilities.id,
          name: facilities.name,
          city: facilities.city,
          lat: facilities.lat,
          lng: facilities.lng,
        })
        .from(facilities)
        .where(eq(facilities.id, input.facilityId))
        .limit(1),
    ]);

    if (existingEmail.length > 0) {
      return {
        ok: false as const,
        status: 409 as const,
        error: 'A user account with this email address already exists.',
      };
    }

    if (existingReg.length > 0) {
      return {
        ok: false as const,
        status: 409 as const,
        error: 'A doctor with this medical registration number already exists.',
      };
    }

    const facility = facRows[0];
    if (!facility) {
      return {
        ok: false as const,
        status: 400 as const,
        error: 'Selected facility was not found.',
      };
    }

    const created = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(userAccounts)
        .values({
          email: normalizedEmail,
          phone: input.phone.trim(),
          fullName: input.fullName.trim(),
          role: input.role,
          isActive: true,
        })
        .returning();

      const [profile] = await tx
        .insert(doctorProfiles)
        .values({
          userId: user.id,
          facilityId: facility.id,
          registrationNumber: normalizedReg,
          specialty: input.specialty.trim(),
          subSpecialty: input.subSpecialty.trim(),
          experienceYears: input.experienceYears,
          consultationFeeInr: input.consultationFeeInr,
          city: input.city.trim() || facility.city,
          lat: facility.lat,
          lng: facility.lng,
          acceptingReferrals: input.acceptingReferrals,
          verificationStatus: input.verificationStatus,
          ratingAvg: '4.7',
        })
        .returning();

      const docType = input.credentialDocumentType?.trim();
      if (docType) {
        const isVerified = input.verificationStatus === 'VERIFIED';
        await tx.insert(credentialEvidence).values({
          doctorId: profile.id,
          facilityId: facility.id,
          documentType: docType,
          storagePath: `credentials/admin-added-${profile.id}.pdf`,
          status: isVerified ? 'APPROVED' : 'PENDING',
          reviewNotes: isVerified
            ? 'Verified during admin onboarding.'
            : 'Added by admin pending credential review.',
          reviewedBy: isVerified ? actor.userId : null,
          reviewedAt: isVerified ? new Date() : null,
        });
      }

      return {
        doctorId: profile.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        registrationNumber: profile.registrationNumber,
        specialty: profile.specialty,
        subSpecialty: profile.subSpecialty,
        experienceYears: profile.experienceYears,
        consultationFeeInr: profile.consultationFeeInr,
        city: profile.city,
        acceptingReferrals: profile.acceptingReferrals,
        verificationStatus: profile.verificationStatus,
        facilityId: facility.id,
        facilityName: facility.name,
        createdAt: profile.createdAt.toISOString(),
      };
    });

    return { ok: true as const, status: 201 as const, doctor: created };
  } catch (error) {
    const pgCode =
      (error as { code?: string; cause?: { code?: string } })?.code ??
      (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      return {
        ok: false as const,
        status: 409 as const,
        error: 'A doctor with this email or registration number already exists.',
      };
    }
    return sanitizeError('createDoctorByAdmin', error);
  }
}

export async function decideVerification(
  doctorId: string,
  action: 'VERIFY' | 'REJECT' | 'SUSPEND',
  reviewNotes: string,
  actor: ActiveActor,
) {
  try {
    const statusMap = {
      VERIFY: 'VERIFIED',
      REJECT: 'REJECTED',
      SUSPEND: 'SUSPENDED',
    } as const;

    const nextStatus = statusMap[action];

    await db.transaction(async (tx) => {
      const [doc] = await tx
        .update(doctorProfiles)
        .set({ verificationStatus: nextStatus })
        .where(eq(doctorProfiles.id, doctorId))
        .returning();

      if (doc && action === 'VERIFY') {
        await tx
          .update(facilities)
          .set({ verificationStatus: 'VERIFIED' })
          .where(eq(facilities.id, doc.facilityId));
      }

      await tx
        .update(credentialEvidence)
        .set({
          status: action === 'VERIFY' ? 'APPROVED' : 'REJECTED',
          reviewNotes,
          reviewedBy: actor.userId,
          reviewedAt: new Date(),
        })
        .where(eq(credentialEvidence.doctorId, doctorId));
    });

    return { ok: true, verificationStatus: nextStatus };
  } catch (error) {
    return sanitizeError('decideVerification', error);
  }
}

export async function getAdminAnalytics() {
  try {
    const [allRefs, events, complaints] = await Promise.all([
      db.select().from(referrals).orderBy(desc(referrals.createdAt)),
      db.select().from(referralEvents).orderBy(desc(referralEvents.createdAt)).limit(60),
      db
        .select({
          id: complaintCases.id,
          referralId: complaintCases.referralId,
          category: complaintCases.category,
          description: complaintCases.description,
          status: complaintCases.status,
          resolutionNotes: complaintCases.resolutionNotes,
          createdAt: complaintCases.createdAt,
          reporterName: userAccounts.fullName,
        })
        .from(complaintCases)
        .innerJoin(userAccounts, eq(complaintCases.reporterId, userAccounts.id))
        .orderBy(desc(complaintCases.createdAt)),
    ]);

    const total = allRefs.length;
    const acceptedOrClosed = allRefs.filter((r) =>
      ['ACCEPTED', 'ATTENDED', 'CLOSED'].includes(r.status),
    ).length;
    const fallbackCount = allRefs.filter((r) =>
      ['PATIENT_CHOICE_OPEN', 'PATIENT_SELECTED'].includes(r.status),
    ).length;
    const emergencyCount = allRefs.filter((r) => r.status === 'EMERGENCY_BYPASS').length;

    const acceptTimesMinutes = allRefs
      .filter((r) => r.acceptedAt && r.createdAt)
      .map((r) => (r.acceptedAt!.getTime() - r.createdAt.getTime()) / 60_000)
      .sort((a, b) => a - b);

    const medianAcceptMinutes =
      acceptTimesMinutes.length > 0
        ? Math.round(acceptTimesMinutes[Math.floor(acceptTimesMinutes.length / 2)] * 10) / 10
        : 0;

    return {
      kpis: {
        totalReferrals: total,
        firstToAcceptFillRatePct: total > 0 ? Math.round((acceptedOrClosed / total) * 100) : 0,
        patientFallbackRatePct: total > 0 ? Math.round((fallbackCount / total) * 100) : 0,
        medianAcceptMinutes,
        emergencyBypasses: emergencyCount,
        activeBroadcasts: allRefs.filter((r) => r.status === 'BROADCASTING').length,
      },
      auditEvents: events.map((e) => ({
        id: e.id,
        referralId: e.referralId,
        actorId: e.actorId,
        actorRole: e.actorRole,
        eventType: e.eventType,
        metadata: e.metadata as Record<string, unknown>,
        createdAt: e.createdAt.toISOString(),
      })),
      complaints: complaints.map((c) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    return sanitizeError('getAdminAnalytics', error);
  }
}

export async function updateComplaintCase(
  complaintId: string,
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED',
  resolutionNotes: string,
) {
  try {
    const [updated] = await db
      .update(complaintCases)
      .set({ status, resolutionNotes })
      .where(eq(complaintCases.id, complaintId))
      .returning();
    return updated;
  } catch (error) {
    return sanitizeError('updateComplaintCase', error);
  }
}

export async function getNotificationsForActor(actor: ActiveActor) {
  try {
    const rows = await db
      .select({ item: notifications, senderId: referrals.referringDoctorId, assignedId: referrals.assignedDoctorId })
      .from(notifications)
      .leftJoin(referrals, eq(notifications.referralId, referrals.id))
      .where(eq(notifications.userId, actor.userId))
      .orderBy(desc(notifications.createdAt))
      .limit(25);
    return rows.map(({ item, senderId, assignedId }) => ({
      ...item,
      sentByMe: !!actor.doctorProfileId && senderId === actor.doctorProfileId,
      assignedToMe: !!actor.doctorProfileId && assignedId === actor.doctorProfileId,
      createdAt: item.createdAt.toISOString(),
    }));
  } catch (error) {
    return sanitizeError('getNotificationsForActor', error);
  }
}

export async function markNotificationsRead(actor: ActiveActor) {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.userId, actor.userId), sql`is_read = false`));
    return { ok: true };
  } catch (error) {
    return sanitizeError('markNotificationsRead', error);
  }
}
