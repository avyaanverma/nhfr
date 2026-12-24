import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgTable as publicTable,
  pgSchema,
  type PgTableFn,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { demoMode, demoSchema } from './demo.ts';

const pgTable: PgTableFn<typeof demoSchema | undefined> = demoMode ? pgSchema(demoSchema).table : publicTable;

// 1. user_accounts
export const userAccounts = pgTable('user_accounts', {
  id: uuid('id').defaultRandom().primaryKey(),
  firebaseUid: text('firebase_uid').unique(),
  email: text('email').notNull().unique(),
  phone: text('phone').notNull().default(''),
  fullName: text('full_name').notNull(),
  role: text('role').notNull(), // 'REFERRING_DOCTOR' | 'RECEIVING_DOCTOR' | 'FACILITY_ADMIN' | 'PATIENT' | 'VERIFICATION_REVIEWER' | 'PLATFORM_ADMIN'
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 2. facilities
export const facilities = pgTable('facilities', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull(), // 'HOSPITAL' | 'CLINIC' | 'DIAGNOSTIC_CENTER'
  city: text('city').notNull(),
  state: text('state').notNull(),
  address: text('address').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  emergencyPhone: text('emergency_phone').notNull(),
  verificationStatus: text('verification_status').notNull().default('PENDING'), // 'PENDING' | 'VERIFIED' | 'SUSPENDED'
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 3. doctor_profiles
export const doctorProfiles = pgTable(
  'doctor_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => userAccounts.id)
      .notNull(),
    facilityId: uuid('facility_id')
      .references(() => facilities.id)
      .notNull(),
    registrationNumber: text('registration_number').notNull().unique(),
    specialty: text('specialty').notNull(),
    subSpecialty: text('sub_specialty').notNull().default(''),
    experienceYears: integer('experience_years').notNull().default(5),
    consultationFeeInr: integer('consultation_fee_inr').notNull().default(800),
    city: text('city').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    acceptingReferrals: boolean('accepting_referrals').notNull().default(true),
    verificationStatus: text('verification_status').notNull().default('PENDING'), // 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED'
    ratingAvg: numeric('rating_avg', { precision: 2, scale: 1 }).notNull().default('4.7'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_doctors_specialty_city_verified').on(
      table.specialty,
      table.city,
      table.verificationStatus,
      table.acceptingReferrals,
    ),
  ],
);

// 4. credential_evidence
export const credentialEvidence = pgTable('credential_evidence', {
  id: uuid('id').defaultRandom().primaryKey(),
  doctorId: uuid('doctor_id').references(() => doctorProfiles.id),
  facilityId: uuid('facility_id').references(() => facilities.id),
  documentType: text('document_type').notNull(),
  storagePath: text('storage_path').notNull(),
  reviewedBy: uuid('reviewed_by').references(() => userAccounts.id),
  status: text('status').notNull().default('PENDING'), // 'PENDING' | 'APPROVED' | 'REJECTED'
  reviewNotes: text('review_notes').notNull().default(''),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
});

// 5. patients
export const patients = pgTable('patients', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => userAccounts.id),
  fullName: text('full_name').notNull(),
  age: integer('age').notNull(),
  sex: text('sex').notNull(), // 'MALE' | 'FEMALE' | 'OTHER'
  phone: text('phone').notNull(),
  city: text('city').notNull(),
  abhaId: text('abha_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 6. referrals (Parent Record)
export const referrals = pgTable(
  'referrals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    referralCode: text('referral_code').notNull().unique(),
    patientId: uuid('patient_id')
      .references(() => patients.id)
      .notNull(),
    referringDoctorId: uuid('referring_doctor_id')
      .references(() => doctorProfiles.id)
      .notNull(),
    specialty: text('specialty').notNull(),
    urgency: text('urgency').notNull(), // 'EMERGENCY' | 'URGENT' | 'ROUTINE'
    triageSummary: text('triage_summary').notNull(),
    clinicalNotes: text('clinical_notes').notNull(),
    shortMessage: text('short_message'),
    prescriptionImagePath: text('prescription_image_path'),
    targetCity: text('target_city').notNull(),
    targetRadiusKm: integer('target_radius_km').notNull().default(25),
    broadcastMode: text('broadcast_mode').notNull().default('ALL_MATCHING'), // 'ALL_MATCHING' | 'WAVE_BASED' | 'MANUAL_POOL'
    waveSize: integer('wave_size').notNull().default(20),
    currentWave: integer('current_wave').notNull().default(1),
    totalNotifiedCount: integer('total_notified_count').notNull().default(0),
    status: text('status').notNull().default('BROADCASTING'),
    assignedDoctorId: uuid('assigned_doctor_id').references(() => doctorProfiles.id),
    responseDeadlineAt: timestamp('response_deadline_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    attendedAt: timestamp('attended_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    closureSummary: text('closure_summary'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_referrals_status_deadline').on(table.status, table.responseDeadlineAt)],
);

// 7. consent_records
export const consentRecords = pgTable('consent_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  patientId: uuid('patient_id')
    .references(() => patients.id)
    .notNull(),
  referralId: uuid('referral_id')
    .references(() => referrals.id, { onDelete: 'cascade' })
    .notNull(),
  consentGiven: boolean('consent_given').notNull().default(true),
  scope: text('scope').notNull().default('REFERRAL_AND_PRESCRIPTION_SHARING'),
  capturedBy: uuid('captured_by')
    .references(() => userAccounts.id)
    .notNull(),
  capturedAt: timestamp('captured_at', { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
});

// 8. referral_offers (Child Rows — 1 per notified doctor; supports unlimited N)
export const referralOffers = pgTable(
  'referral_offers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    referralId: uuid('referral_id')
      .references(() => referrals.id, { onDelete: 'cascade' })
      .notNull(),
    targetDoctorId: uuid('target_doctor_id')
      .references(() => doctorProfiles.id)
      .notNull(),
    waveNumber: integer('wave_number').notNull().default(1),
    status: text('status').notNull().default('PENDING'), // 'PENDING' | 'VIEWED' | 'ACCEPTED' | 'DECLINED' | 'INFO_REQUESTED' | 'EXPIRED_CLAIMED' | 'TIMED_OUT'
    infoRequestNote: text('info_request_note'),
    declineReason: text('decline_reason'),
    viewedAt: timestamp('viewed_at', { withTimezone: true }),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_referral_offers_referral_doctor').on(table.referralId, table.targetDoctorId),
    index('idx_offers_target_status').on(table.targetDoctorId, table.status),
  ],
);

// 9. referral_events (Immutable Append-Only Audit Log)
export const referralEvents = pgTable('referral_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  referralId: uuid('referral_id')
    .references(() => referrals.id, { onDelete: 'cascade' })
    .notNull(),
  actorId: uuid('actor_id').notNull(),
  actorRole: text('actor_role').notNull(),
  eventType: text('event_type').notNull(),
  metadata: jsonb('metadata').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 10. notifications
export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => userAccounts.id)
    .notNull(),
  referralId: uuid('referral_id').references(() => referrals.id),
  channel: text('channel').notNull().default('IN_APP'), // 'IN_APP' | 'SMS' | 'WHATSAPP' | 'EMAIL'
  title: text('title').notNull(),
  body: text('body').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 11. complaint_cases
export const complaintCases = pgTable('complaint_cases', {
  id: uuid('id').defaultRandom().primaryKey(),
  referralId: uuid('referral_id').references(() => referrals.id),
  reporterId: uuid('reporter_id')
    .references(() => userAccounts.id)
    .notNull(),
  againstDoctorId: uuid('against_doctor_id').references(() => doctorProfiles.id),
  category: text('category').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull().default('OPEN'), // 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED'
  resolutionNotes: text('resolution_notes').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 12. system_settings
export const systemSettings = pgTable('system_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
});

export const credentials = pgTable('account_credentials', {
  userId: uuid('user_id').primaryKey().references(() => userAccounts.id, { onDelete: 'cascade' }),
  passwordHash: text('password_hash').notNull(),
});

export const sessions = pgTable('account_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: uuid('user_id').notNull().references(() => userAccounts.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

export const authLimits = pgTable('auth_limits', {
  bucket: text('bucket').primaryKey(),
  tries: integer('tries').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});
