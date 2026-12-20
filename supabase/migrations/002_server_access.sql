-- NHFR uses the server-side database connection only.
ALTER TABLE public.user_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credential_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.user_accounts,
  public.facilities,
  public.doctor_profiles,
  public.credential_evidence,
  public.patients,
  public.referrals,
  public.consent_records,
  public.referral_offers,
  public.referral_events,
  public.notifications,
  public.complaint_cases,
  public.system_settings
FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.accept_referral_offer(uuid, uuid) SECURITY INVOKER;
REVOKE EXECUTE ON FUNCTION public.accept_referral_offer(uuid, uuid) FROM PUBLIC, anon, authenticated;
