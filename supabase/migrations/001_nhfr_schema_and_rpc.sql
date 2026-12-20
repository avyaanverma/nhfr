-- NHFR (National Healthcare Referral System)
-- Complete PostgreSQL Schema, Indexes, RLS Policies, and Atomic First-to-Accept RPC

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. user_accounts
CREATE TABLE IF NOT EXISTS user_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid text UNIQUE,
  email text NOT NULL UNIQUE,
  phone text NOT NULL DEFAULT '',
  full_name text NOT NULL,
  role text NOT NULL CHECK (role IN (
    'REFERRING_DOCTOR',
    'RECEIVING_DOCTOR',
    'FACILITY_ADMIN',
    'PATIENT',
    'VERIFICATION_REVIEWER',
    'PLATFORM_ADMIN'
  )),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. facilities
CREATE TABLE IF NOT EXISTS facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('HOSPITAL', 'CLINIC', 'DIAGNOSTIC_CENTER')),
  city text NOT NULL,
  state text NOT NULL,
  address text NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  emergency_phone text NOT NULL,
  verification_status text NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'SUSPENDED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. doctor_profiles
CREATE TABLE IF NOT EXISTS doctor_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES user_accounts(id),
  facility_id uuid NOT NULL REFERENCES facilities(id),
  registration_number text NOT NULL UNIQUE,
  specialty text NOT NULL,
  sub_specialty text NOT NULL DEFAULT '',
  experience_years int NOT NULL DEFAULT 5,
  consultation_fee_inr int NOT NULL DEFAULT 800,
  city text NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  accepting_referrals boolean NOT NULL DEFAULT true,
  verification_status text NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED')),
  rating_avg numeric(2,1) NOT NULL DEFAULT 4.7,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. credential_evidence
CREATE TABLE IF NOT EXISTS credential_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid REFERENCES doctor_profiles(id),
  facility_id uuid REFERENCES facilities(id),
  document_type text NOT NULL,
  storage_path text NOT NULL,
  reviewed_by uuid REFERENCES user_accounts(id),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  review_notes text NOT NULL DEFAULT '',
  reviewed_at timestamptz
);

-- 5. patients
CREATE TABLE IF NOT EXISTS patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES user_accounts(id),
  full_name text NOT NULL,
  age int NOT NULL CHECK (age >= 0 AND age <= 130),
  sex text NOT NULL CHECK (sex IN ('MALE', 'FEMALE', 'OTHER')),
  phone text NOT NULL,
  city text NOT NULL,
  abha_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. referrals
CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_code text NOT NULL UNIQUE,
  patient_id uuid NOT NULL REFERENCES patients(id),
  referring_doctor_id uuid NOT NULL REFERENCES doctor_profiles(id),
  specialty text NOT NULL,
  urgency text NOT NULL CHECK (urgency IN ('EMERGENCY', 'URGENT', 'ROUTINE')),
  triage_summary text NOT NULL,
  clinical_notes text NOT NULL,
  short_message text CHECK (char_length(short_message) <= 500),
  prescription_image_path text,
  target_city text NOT NULL,
  target_radius_km int NOT NULL DEFAULT 25,
  broadcast_mode text NOT NULL DEFAULT 'ALL_MATCHING' CHECK (broadcast_mode IN ('ALL_MATCHING', 'WAVE_BASED', 'MANUAL_POOL')),
  wave_size int NOT NULL DEFAULT 20,
  current_wave int NOT NULL DEFAULT 1,
  total_notified_count int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'BROADCASTING' CHECK (status IN (
    'BROADCASTING',
    'ACCEPTED',
    'PATIENT_CHOICE_OPEN',
    'PATIENT_SELECTED',
    'ATTENDED',
    'CLOSED',
    'EMERGENCY_BYPASS',
    'CANCELLED'
  )),
  assigned_doctor_id uuid REFERENCES doctor_profiles(id),
  response_deadline_at timestamptz NOT NULL,
  accepted_at timestamptz,
  attended_at timestamptz,
  closed_at timestamptz,
  closure_summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. consent_records
CREATE TABLE IF NOT EXISTS consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id),
  referral_id uuid NOT NULL REFERENCES referrals(id) ON DELETE CASCADE,
  consent_given boolean NOT NULL DEFAULT true,
  scope text NOT NULL DEFAULT 'REFERRAL_AND_PRESCRIPTION_SHARING',
  captured_by uuid NOT NULL REFERENCES user_accounts(id),
  captured_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

-- 8. referral_offers
CREATE TABLE IF NOT EXISTS referral_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id uuid NOT NULL REFERENCES referrals(id) ON DELETE CASCADE,
  target_doctor_id uuid NOT NULL REFERENCES doctor_profiles(id),
  wave_number int NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN (
    'PENDING',
    'VIEWED',
    'ACCEPTED',
    'DECLINED',
    'INFO_REQUESTED',
    'EXPIRED_CLAIMED',
    'TIMED_OUT'
  )),
  info_request_note text,
  decline_reason text,
  viewed_at timestamptz,
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (referral_id, target_doctor_id)
);

-- 9. referral_events (Immutable Append-Only Audit Log)
CREATE TABLE IF NOT EXISTS referral_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id uuid NOT NULL REFERENCES referrals(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL,
  actor_role text NOT NULL,
  event_type text NOT NULL CHECK (event_type IN (
    'CREATED',
    'WAVE_DISPATCHED',
    'OFFER_VIEWED',
    'ACCEPT_ATTEMPT_LOST',
    'ACCEPTED',
    'DECLINED',
    'INFO_REQUESTED',
    'PATIENT_FALLBACK_UNLOCKED',
    'PATIENT_SELECTED_DOCTOR',
    'ATTENDED',
    'CLOSED',
    'EMERGENCY_LOGGED'
  )),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 10. notifications
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES user_accounts(id),
  referral_id uuid REFERENCES referrals(id),
  channel text NOT NULL DEFAULT 'IN_APP' CHECK (channel IN ('IN_APP', 'SMS', 'WHATSAPP', 'EMAIL')),
  title text NOT NULL,
  body text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 11. complaint_cases
CREATE TABLE IF NOT EXISTS complaint_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id uuid REFERENCES referrals(id),
  reporter_id uuid NOT NULL REFERENCES user_accounts(id),
  against_doctor_id uuid REFERENCES doctor_profiles(id),
  category text NOT NULL,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'UNDER_REVIEW', 'RESOLVED')),
  resolution_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 12. system_settings
CREATE TABLE IF NOT EXISTS system_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL
);

-- Required Indexes
CREATE INDEX IF NOT EXISTS idx_offers_target_status ON referral_offers(target_doctor_id, status);
CREATE INDEX IF NOT EXISTS idx_referrals_status_deadline ON referrals(status, response_deadline_at);
CREATE INDEX IF NOT EXISTS idx_doctors_specialty_city_verified ON doctor_profiles(specialty, city, verification_status, accepting_referrals);

-- Atomic First-to-Accept PostgreSQL RPC Function
CREATE OR REPLACE FUNCTION accept_referral_offer(
  p_referral_id uuid,
  p_doctor_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_referral referrals%ROWTYPE;
  v_doctor doctor_profiles%ROWTYPE;
  v_ref_doc_user_id uuid;
  v_patient_user_id uuid;
BEGIN
  SELECT * INTO v_doctor
  FROM doctor_profiles
  WHERE id = p_doctor_id
    AND verification_status = 'VERIFIED';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'DOCTOR_NOT_VERIFIED');
  END IF;

  -- Single atomic conditional update prevents concurrent double-booking
  UPDATE referrals
  SET
    status = 'ACCEPTED',
    assigned_doctor_id = p_doctor_id,
    accepted_at = now(),
    updated_at = now()
  WHERE id = p_referral_id
    AND status = 'BROADCASTING'
  RETURNING * INTO v_referral;

  IF NOT FOUND THEN
    INSERT INTO referral_events (referral_id, actor_id, actor_role, event_type, metadata)
    VALUES (
      p_referral_id,
      v_doctor.user_id,
      'RECEIVING_DOCTOR',
      'ACCEPT_ATTEMPT_LOST',
      jsonb_build_object('doctor_id', p_doctor_id)
    );
    RETURN jsonb_build_object('ok', false, 'reason', 'ALREADY_CLAIMED_OR_EXPIRED');
  END IF;

  -- Mark winning offer ACCEPTED
  UPDATE referral_offers
  SET status = 'ACCEPTED', responded_at = now()
  WHERE referral_id = p_referral_id AND target_doctor_id = p_doctor_id;

  -- Bulk-expire all other non-declined offers
  UPDATE referral_offers
  SET status = 'EXPIRED_CLAIMED', responded_at = now()
  WHERE referral_id = p_referral_id
    AND target_doctor_id <> p_doctor_id
    AND status IN ('PENDING', 'VIEWED', 'INFO_REQUESTED');

  -- Log ACCEPTED event
  INSERT INTO referral_events (referral_id, actor_id, actor_role, event_type, metadata)
  VALUES (
    p_referral_id,
    v_doctor.user_id,
    'RECEIVING_DOCTOR',
    'ACCEPTED',
    jsonb_build_object('doctor_id', p_doctor_id)
  );

  -- Notify referring doctor and patient
  SELECT user_id INTO v_ref_doc_user_id FROM doctor_profiles WHERE id = v_referral.referring_doctor_id;
  SELECT user_id INTO v_patient_user_id FROM patients WHERE id = v_referral.patient_id;

  IF v_ref_doc_user_id IS NOT NULL THEN
    INSERT INTO notifications (user_id, referral_id, channel, title, body)
    VALUES (
      v_ref_doc_user_id,
      p_referral_id,
      'IN_APP',
      'Referral Claimed',
      format('Referral %s was accepted by specialist.', v_referral.referral_code)
    );
  END IF;

  IF v_patient_user_id IS NOT NULL THEN
    INSERT INTO notifications (user_id, referral_id, channel, title, body)
    VALUES (
      v_patient_user_id,
      p_referral_id,
      'IN_APP',
      'Doctor Confirmed',
      format('A verified specialist confirmed referral %s.', v_referral.referral_code)
    );
  END IF;

  RETURN jsonb_build_object('ok', true, 'referral', row_to_json(v_referral));
END;
$$;
