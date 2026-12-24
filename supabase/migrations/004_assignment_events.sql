-- Apply in the target schema in one transaction. Existing events remain intact.
ALTER TABLE referral_events DROP CONSTRAINT IF EXISTS referral_events_event_type_check;
ALTER TABLE referral_events ADD CONSTRAINT referral_events_event_type_check CHECK (event_type IN (
  'CREATED', 'WAVE_DISPATCHED', 'OFFER_VIEWED', 'ACCEPT_ATTEMPT_LOST', 'ACCEPTED',
  'DECLINED', 'INFO_REQUESTED', 'PATIENT_FALLBACK_UNLOCKED', 'PATIENT_SELECTED_DOCTOR',
  'ATTENDED', 'CLOSED', 'EMERGENCY_LOGGED', 'CANCELLED',
  'ADMIN_UNACCEPTED_ALERT', 'ADMIN_MANUAL_ASSIGNED'
));
CREATE UNIQUE INDEX IF NOT EXISTS one_admin_unaccepted_alert_per_referral
  ON referral_events (referral_id) WHERE event_type = 'ADMIN_UNACCEPTED_ALERT';
