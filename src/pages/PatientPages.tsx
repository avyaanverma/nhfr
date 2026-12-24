import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Clock,
  FileCheck2,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  CountdownTimer,
  StatusBadge,
} from '../components/referrals/StatusBadge.tsx';
import type { ActiveActor, DirectoryDoctor, ReferralSummary } from '../types/nhfr.ts';

export function PatientDashboardPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [patientId, setPatientId] = useState<string | null>(null);
  const [referrals, setReferrals] = useState<ReferralSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    apiRequest<{ referrals: ReferralSummary[] }>('/api/v1/referrals')
      .then((res) => setReferrals(res.referrals))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    apiRequest<{ actor: ActiveActor }>('/api/v1/me')
      .then(({ actor }) => setPatientId(actor.patientId ?? null))
      .catch(() => {});
    load();
    const timer = window.setInterval(load, 5000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="ts-title text-[clamp(1.75rem,3vw,2.35rem)] text-[#111816]">
          My referrals
        </h2>
        <p className="text-[14.5px] text-[#43524E] mt-1.5">
          Follow specialist confirmations, review your sharing consent, or choose your own doctor if fallback opens.
        </p>
      </div>

      {patientId && (
        <section className="rounded-2xl border border-[#D3DDD9] p-4">
          <h3 className="text-sm font-semibold">Your patient ID</h3>
          <p className="mt-1 text-sm text-[#43524E]">Share it with a doctor when you agree to a referral.</p>
          <code className="mt-2 block break-all text-sm">{patientId}</code>
        </section>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-[#667570]">Loading your referrals...</div>
      ) : referrals.length === 0 ? (
        <div className="py-16 text-center text-[15px] text-[#667570] border-t border-[#D3DDD9]">
          You have no active referrals at the moment.
        </div>
      ) : (
        <div className="divide-y divide-[#D3DDD9] border-t border-[#D3DDD9]">
          {referrals.map((r) => (
            <div
              key={r.id}
              className="py-7 flex flex-col md:flex-row md:items-center justify-between gap-5"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono tabular-nums text-[12.5px] font-medium text-[#111816]">
                    {r.referralCode}
                  </span>
                  <StatusBadge status={r.status} />
                </div>
                <h3 className="font-display font-semibold text-[19px] text-[#111816]">
                  {r.specialty} consultation · Referred by {r.referringDoctor.fullName}
                </h3>
                <p className="text-[14px] text-[#43524E]">
                  {r.status === 'BROADCASTING' && (
                    <>
                      Notifying verified {r.specialty} doctors near {r.targetCity} · Window closes in{' '}
                      <CountdownTimer deadlineIso={r.responseDeadlineAt} compact />
                    </>
                  )}
                  {r.status === 'PATIENT_CHOICE_OPEN' && (
                    <span className="text-[#34429E] font-medium">
                      No doctor confirmed in time. You can choose a verified specialist directly now.
                    </span>
                  )}
                  {r.assignedDoctor && (
                    <span>
                      Confirmed with {r.assignedDoctor.fullName} at {r.assignedDoctor.facilityName}
                    </span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {r.status === 'PATIENT_CHOICE_OPEN' && (
                  <button
                    type="button"
                    onClick={() => onNavigate(`/patient/referrals/${r.id}/choose`)}
                    className="ts-button !bg-[#34429E]"
                  >
                    <span>Choose doctor</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate(`/patient/referrals/${r.id}`)}
                  className="ts-button-ghost"
                >
                  Track progress
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PatientTrackerPage({
  referralId,
  onNavigate,
}: {
  referralId: string;
  onNavigate: (path: string) => void;
}) {
  const [referral, setReferral] = useState<ReferralSummary | null>(null);
  const [consent, setConsent] = useState<{ consentGiven: boolean; capturedAt: string; scope: string } | null>(null);

  const load = () => {
    apiRequest<{
      referral: ReferralSummary;
      consent: { consentGiven: boolean; capturedAt: string; scope: string } | null;
    }>(`/api/v1/referrals/${referralId}`)
      .then((res) => {
        setReferral(res.referral);
        setConsent(res.consent);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 4000);
    return () => window.clearInterval(timer);
  }, [referralId]);

  if (!referral) {
    return <div className="p-10 text-center text-sm text-[#667570]">Loading referral tracker...</div>;
  }

  const steps = [
    { label: 'Created', done: true },
    {
      label: 'Notifying doctors',
      done: ['BROADCASTING', 'ACCEPTED', 'PATIENT_CHOICE_OPEN', 'PATIENT_SELECTED', 'ATTENDED', 'CLOSED'].includes(
        referral.status,
      ),
    },
    {
      label: 'Doctor confirmed',
      done: ['ACCEPTED', 'PATIENT_SELECTED', 'ATTENDED', 'CLOSED'].includes(referral.status),
    },
    { label: 'Visit completed', done: ['ATTENDED', 'CLOSED'].includes(referral.status) },
    { label: 'Closed', done: referral.status === 'CLOSED' },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-10">
      <div className="flex items-start gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('/patient/dashboard')}
          className="mt-1 p-2 rounded-full border border-[#CFDAD5] bg-white text-[#43524E] hover:text-[#111816]"
          aria-label="Back to referrals"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-display font-bold text-[22px] text-[#111816] font-mono tabular-nums">
              {referral.referralCode}
            </h2>
            <StatusBadge status={referral.status} />
          </div>
          <p className="text-[13.5px] text-[#667570] mt-0.5">
            {referral.specialty} referral · Initiated by {referral.referringDoctor.fullName}
          </p>
        </div>
      </div>

      {/* 5-Step Route Tracker */}
      <section className="py-7 border-y border-[#D3DDD9]">
        <h3 className="font-display font-semibold text-[15px] text-[#111816] mb-6">
          Referral route
        </h3>
        <div className="relative pl-6 sm:pl-0">
          <div className="sm:hidden absolute left-[7px] top-3 bottom-3 w-[1.5px] bg-[#C5D2CD]" />
          <div className="hidden sm:block absolute left-3 right-3 top-[10px] h-[1.5px] bg-[#C5D2CD]" />
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-5 sm:gap-3">
            {steps.map((s) => (
              <div key={s.label} className="relative flex sm:flex-col items-center sm:items-start gap-3.5 sm:gap-2.5">
                <span
                  className={`relative z-10 w-[21px] h-[21px] rounded-full border-2 flex items-center justify-center shrink-0 -ml-[26px] sm:ml-0 ${
                    s.done
                      ? 'bg-[#0D5C54] border-[#0D5C54]'
                      : 'bg-[#F5F7F6] border-[#9CB0A9]'
                  }`}
                >
                  {s.done && <span className="w-2 h-2 rounded-full bg-white" />}
                </span>
                <p className={`text-[13.5px] ${s.done ? 'font-semibold text-[#111816]' : 'text-[#667570]'}`}>
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dynamic Status Banner */}
      {referral.status === 'BROADCASTING' && (
        <div className="bg-[#FDF3E3] rounded-2xl p-6 space-y-2">
          <div className="flex items-center gap-2 text-[#9A5508] text-[14px] font-semibold">
            <Clock className="w-4 h-4" />
            Matching verified {referral.specialty} specialists
          </div>
          <p className="text-[15px] text-[#3B2608] leading-relaxed">
            We are notifying verified {referral.specialty} doctors near {referral.targetCity}. If no doctor confirms within{' '}
            <CountdownTimer deadlineIso={referral.responseDeadlineAt} onExpire={load} />, you can choose any verified specialist yourself.
          </p>
        </div>
      )}

      {referral.status === 'PATIENT_CHOICE_OPEN' && (
        <div className="bg-[#EAEDFB] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <h3 className="font-display font-bold text-[19px] text-[#232D72]">
              You are in control — choose your specialist
            </h3>
            <p className="text-[14.5px] text-[#353F7A] mt-1">
              No doctor accepted within the broadcast window. Browse verified {referral.specialty} specialists and confirm your preference directly.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(`/patient/referrals/${referral.id}/choose`)}
            className="ts-button !bg-[#34429E] shrink-0"
          >
            <span>Browse specialists</span>
          </button>
        </div>
      )}

      {/* Confirmed Destination */}
      {referral.assignedDoctor && (
        <section className="bg-white border border-[#D3DDD9] rounded-2xl p-7 space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0E6B47]">
              <UserCheck className="w-4 h-4" />
              Confirmed specialist and destination
            </span>
            <span className="text-[12.5px] font-mono tabular-nums text-[#667570]">
              Code: <strong className="text-[#111816]">{referral.referralCode}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="font-display font-bold text-[22px] text-[#111816]">
                {referral.assignedDoctor.fullName}
              </h3>
              <p className="text-[14.5px] text-[#0D5C54] font-medium">
                {referral.assignedDoctor.specialty}
              </p>
              <p className="text-[13.5px] text-[#43524E] mt-3 flex items-start gap-2">
                <Building2 className="w-4 h-4 text-[#667570] shrink-0 mt-0.5" />
                <span>{referral.assignedDoctor.facilityName}</span>
              </p>
              <p className="text-[13.5px] text-[#43524E] mt-1 flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#667570] shrink-0 mt-0.5" />
                <span>{referral.assignedDoctor.facilityAddress}</span>
              </p>
            </div>
            <div className="space-y-2 md:text-right">
              <p className="text-[12.5px] text-[#667570]">OPD consultation fee</p>
              <p className="font-mono tabular-nums text-[26px] font-medium text-[#111816]">
                ₹{referral.assignedDoctor.consultationFeeInr}
              </p>
              <p className="text-[13px] font-mono tabular-nums text-[#43524E] inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" />
                {referral.assignedDoctor.phone}
              </p>
            </div>
          </div>

          {referral.closureSummary && (
            <div className="p-4 rounded-xl bg-[#E6F4ED]/70">
              <p className="text-[12.5px] font-semibold text-[#0E6B47]">Visit summary</p>
              <p className="text-[14.5px] text-[#111816] mt-1">{referral.closureSummary}</p>
            </div>
          )}
        </section>
      )}

      {/* Consent Record */}
      <section className="pt-6 border-t border-[#D3DDD9] flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <FileCheck2 className="w-5 h-5 text-[#0D5C54] mt-0.5 shrink-0" />
          <div>
            <h3 className="font-display font-semibold text-[15px] text-[#111816]">
              Consent and data sharing record
            </h3>
            <p className="text-[13.5px] text-[#43524E] mt-1">
              Scope: {consent?.scope || 'REFERRAL_AND_PRESCRIPTION_SHARING'} · Your clinical details and prescription unlock strictly for your confirmed specialist.
            </p>
            {consent?.capturedAt && (
              <p className="text-[12px] font-mono tabular-nums text-[#667570] mt-1">
                Captured {new Date(consent.capturedAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[#E6F4ED] text-[#0E6B47] shrink-0">
          <ShieldCheck className="w-3.5 h-3.5" />
          Active
        </span>
      </section>
    </div>
  );
}

export function PatientChooseDoctorPage({
  referralId,
  onNavigate,
  onToast,
}: {
  referralId: string;
  onNavigate: (path: string) => void;
  onToast: (msg: string) => void;
}) {
  const [referral, setReferral] = useState<ReferralSummary | null>(null);
  const [doctors, setDoctors] = useState<DirectoryDoctor[]>([]);
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [maxFee, setMaxFee] = useState(2000);
  const [confirmDoc, setConfirmDoc] = useState<DirectoryDoctor | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<{ referral: ReferralSummary }>(`/api/v1/referrals/${referralId}`)
      .then((res) => setReferral(res.referral))
      .catch(() => {});
    apiRequest<{ doctors: DirectoryDoctor[] }>('/api/v1/public/directory')
      .then((res) => setDoctors(res.doctors))
      .catch(() => {});
  }, [referralId]);

  const filteredDoctors = doctors.filter((d) => {
    if (d.id === referral?.referringDoctor.id) return false;
    if (referral && d.specialty !== referral.specialty && !search.trim()) {
      return false;
    }
    if (cityFilter !== 'ALL' && d.city !== cityFilter) return false;
    if (d.consultationFeeInr > maxFee) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return `${d.fullName} ${d.facilityName} ${d.specialty} ${d.city}`.toLowerCase().includes(q);
    }
    return true;
  });

  const handleConfirmChoice = async () => {
    if (!confirmDoc) return;
    setSubmitting(true);
    try {
      await apiRequest(`/api/v1/referrals/${referralId}/patient-select`, {
        method: 'POST',
        body: JSON.stringify({ doctorId: confirmDoc.id }),
      });
      setConfirmDoc(null);
      onToast(`Confirmed ${confirmDoc.fullName}! Your records have been shared with their team.`);
      onNavigate(`/patient/referrals/${referralId}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to assign selected doctor.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-[#EAEDFB] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-[20px] text-[#232D72]">
            No doctor accepted within the window — you are in control.
          </h2>
          <p className="text-[14px] text-[#353F7A] mt-1">
            Pick your preferred verified {referral?.specialty || ''} specialist below to lock the referral immediately.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(`/patient/referrals/${referralId}`)}
          className="ts-button-ghost !bg-white !border-[#CFD6F0] shrink-0"
        >
          Back to tracker
        </button>
      </div>

      {/* Filters */}
      <div className="py-4 border-y border-[#D3DDD9] grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
        <div className="relative">
          <Search className="w-4 h-4 text-[#667570] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search doctor or hospital..."
            className="nhfr-field h-10 pl-10 pr-3"
          />
        </div>
        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="nhfr-field h-10 px-3"
        >
          {['ALL', 'Bengaluru', 'Mumbai', 'New Delhi', 'Hyderabad'].map((c) => (
            <option key={c} value={c}>
              {c === 'ALL' ? 'All cities' : c}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-3 px-2 text-[13px] text-[#43524E]">
          <span className="whitespace-nowrap font-mono tabular-nums">Max fee: ₹{maxFee}</span>
          <input
            type="range"
            min={500}
            max={2500}
            step={100}
            value={maxFee}
            onChange={(e) => setMaxFee(Number(e.target.value))}
            className="w-full accent-[#0D5C54]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
        {filteredDoctors.map((doc) => (
          <article
            key={doc.id}
            className="pt-5 border-t border-[#CFDAD5] flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display font-semibold text-[18px] text-[#111816]">
                    {doc.fullName}
                  </h3>
                  <p className="text-[13px] text-[#0D5C54] font-medium mt-0.5">
                    {doc.specialty} · {doc.experienceYears} yrs exp
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-[#E6F4ED] text-[#0E6B47] shrink-0">
                  <ShieldCheck className="w-3 h-3" />
                  Verified
                </span>
              </div>
              <p className="text-[13.5px] text-[#43524E] mt-3">{doc.facilityName}</p>
              <p className="text-[13px] text-[#667570] mt-0.5">
                {doc.city}, {doc.state}
              </p>
              <p className="mt-3 font-mono tabular-nums text-[13px] font-medium text-[#111816]">
                ₹{doc.consultationFeeInr} · ★ {doc.ratingAvg}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmDoc(doc)}
              className="ts-button w-full !min-block-size-[2.5rem] !text-[13.5px]"
            >
              <span>Choose this doctor</span>
            </button>
          </article>
        ))}
      </div>

      {/* Confirmation Modal */}
      {confirmDoc && (
        <div
          className="fixed inset-0 z-50 bg-[#111816]/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) setConfirmDoc(null);
          }}
        >
          <div className="bg-white border border-[#D3DDD9] rounded-2xl max-w-md w-full p-7 space-y-5">
            <h3 className="font-display font-bold text-[20px] text-[#111816]">
              Confirm specialist selection
            </h3>
            <p className="text-[14.5px] text-[#43524E] leading-relaxed">
              You are selecting <strong className="text-[#111816]">{confirmDoc.fullName}</strong> at{' '}
              <strong className="text-[#111816]">{confirmDoc.facilityName}</strong> (OPD fee ₹{confirmDoc.consultationFeeInr}). Your referral records and prescription unlock for their team immediately.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDoc(null)}
                className="ts-button-ghost"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmChoice}
                className="ts-button"
              >
                <span>{submitting ? 'Confirming...' : 'Confirm selection'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
