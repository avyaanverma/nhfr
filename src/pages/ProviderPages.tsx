import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FileImage,
  HelpCircle,
  Lock,
  MessageSquare,
  Phone,
  Plus,
  Stethoscope,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  CountdownTimer,
  PrescriptionLightbox,
  StatusBadge,
  UrgencyBadge,
} from '../components/referrals/StatusBadge.tsx';
import type { ProviderOfferItem, ReferralSummary } from '../types/nhfr.ts';

export function ProviderPoolPage({
  onNavigate,
  onToast,
}: {
  onNavigate: (path: string) => void;
  onToast: (msg: string) => void;
}) {
  const [accepting, setAccepting] = useState(true);
  const [specialty, setSpecialty] = useState('');
  const [offers, setOffers] = useState<ProviderOfferItem[]>([]);
  const [urgencyFilter, setUrgencyFilter] = useState<'ALL' | 'URGENT' | 'ROUTINE'>('ALL');
  const [loading, setLoading] = useState(true);

  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [lostIds, setLostIds] = useState<Record<string, boolean>>({});
  const [declineTargetId, setDeclineTargetId] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState('Schedule full today');
  const [infoTargetId, setInfoTargetId] = useState<string | null>(null);
  const [infoNote, setInfoNote] = useState('');

  const loadPool = () => {
    apiRequest<{ acceptingReferrals: boolean; specialty: string; offers: ProviderOfferItem[] }>(
      '/api/v1/provider/pool',
    )
      .then((res) => {
        setAccepting(res.acceptingReferrals);
        setSpecialty(res.specialty);
        setOffers(res.offers);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPool();
    const timer = window.setInterval(loadPool, 4000);
    return () => window.clearInterval(timer);
  }, []);

  const handleToggleAvailability = async () => {
    const next = !accepting;
    setAccepting(next);
    await apiRequest('/api/v1/provider/availability', {
      method: 'PATCH',
      body: JSON.stringify({ acceptingReferrals: next }),
    }).catch(() => {});
  };

  const handleAccept = async (referralId: string) => {
    setClaimingId(referralId);
    try {
      const res = await apiRequest<{ ok: true; referral: ReferralSummary }>(
        `/api/v1/offers/${referralId}/accept`,
        { method: 'POST' },
      );
      onToast('Referral claimed! Full clinical details and prescription unlocked.');
      onNavigate(`/provider/cases/${res.referral.id}`);
    } catch (err) {
      const typed = err as Error & { status?: number };
      if (typed.status === 409) {
        setLostIds((prev) => ({ ...prev, [referralId]: true }));
        window.setTimeout(loadPool, 2200);
      } else {
        onToast(typed.message || 'Unable to claim referral.');
      }
    } finally {
      setClaimingId(null);
    }
  };

  const handleDeclineSubmit = async (referralId: string) => {
    try {
      await apiRequest(`/api/v1/offers/${referralId}/decline`, {
        method: 'POST',
        body: JSON.stringify({ reason: declineReason }),
      });
      setDeclineTargetId(null);
      onToast('Offer declined.');
      loadPool();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to decline.');
    }
  };

  const handleInfoSubmit = async (referralId: string) => {
    if (!infoNote.trim()) return;
    try {
      await apiRequest(`/api/v1/offers/${referralId}/request-info`, {
        method: 'POST',
        body: JSON.stringify({ note: infoNote.trim() }),
      });
      setInfoTargetId(null);
      setInfoNote('');
      onToast('Clarification request sent to referring doctor.');
      loadPool();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to send question.');
    }
  };

  const visibleOffers = offers.filter((o) =>
    urgencyFilter === 'ALL' ? true : o.urgency === urgencyFilter,
  );

  return (
    <div className="space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#D3DDD9]">
        <div>
          <h2 className="ts-title text-[clamp(1.75rem,3vw,2.35rem)] text-[#111816]">
            Incoming referral pool
          </h2>
          <p className="text-[14.5px] text-[#43524E] mt-1.5">
            {specialty || 'Specialist'} queue · Anonymized triage until first-to-accept confirmation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EBF1EE] rounded-full">
            {(['ALL', 'URGENT', 'ROUTINE'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setUrgencyFilter(f)}
                className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                  urgencyFilter === f ? 'bg-white text-[#111816]' : 'text-[#43524E]'
                }`}
              >
                {f === 'ALL' ? 'All offers' : f === 'URGENT' ? 'Urgent' : 'Routine'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/provider/referrals/new')}
            className="ts-button gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Refer patient</span>
          </button>

          <button
            type="button"
            onClick={handleToggleAvailability}
            className={`px-4 py-2 rounded-full text-[12.5px] font-semibold whitespace-nowrap transition-colors ${
              accepting
                ? 'bg-[#E6F4ED] text-[#0E6B47]'
                : 'bg-[#EBF1EE] text-[#43524E]'
            }`}
          >
            {accepting ? 'Accepting referrals: Online' : 'Accepting referrals: Paused'}
          </button>
        </div>
      </div>

      {/* Offer Stream */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 bg-[#EDF2EF]/70 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : visibleOffers.length === 0 ? (
        <div className="py-16 text-center space-y-4">
          <p className="text-[16px] font-medium text-[#111816]">
            No pending broadcast offers right now.
          </p>
          <p className="text-[14px] text-[#667570] max-w-md mx-auto">
            New matching referrals appear here automatically. Review confirmed referrals in Assigned cases.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/provider/assigned')}
            className="ts-button-ghost"
          >
            View assigned cases
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#D3DDD9]">
          {visibleOffers.map((offer) => {
            const isLost = Boolean(lostIds[offer.referralId]);
            const isClaiming = claimingId === offer.referralId;
            return (
              <article
                key={offer.offerId}
                className={`py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start transition-opacity ${
                  isLost ? 'opacity-50' : ''
                }`}
              >
                <div className="lg:col-span-8 space-y-3">
                  {isLost && (
                    <div className="inline-block px-3 py-1.5 rounded-full bg-[#EBF1EE] text-[#43524E] text-[12px] font-semibold">
                      Already claimed by another specialist
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <UrgencyBadge urgency={offer.urgency} />
                    <span className="font-mono tabular-nums text-[12.5px] text-[#667570]">
                      {offer.referralCode}
                    </span>
                    <span className="text-[12.5px] text-[#667570]">
                      Ends in <CountdownTimer deadlineIso={offer.responseDeadlineAt} compact />
                    </span>
                  </div>

                  <h3 className="font-display font-semibold text-[21px] text-[#111816]">
                    {offer.specialty} · {offer.patientAge}
                    {offer.patientSex[0]} · {offer.targetCity}
                  </h3>
                  <p className="text-[15.5px] text-[#2B3A36] leading-relaxed max-w-[66ch]">
                    {offer.triageSummary}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px] text-[#667570]">
                    <span>From: {offer.referringFacility}</span>
                    {offer.hasPrescription && (
                      <span className="inline-flex items-center gap-1.5 text-[#0D5C54] font-medium">
                        <Lock className="w-3.5 h-3.5" />
                        Prescription attached
                      </span>
                    )}
                    {offer.hasShortMessage && (
                      <span className="inline-flex items-center gap-1.5 text-[#0D5C54] font-medium">
                        <MessageSquare className="w-3.5 h-3.5" />
                        Note included
                      </span>
                    )}
                  </div>

                  {/* Inline Decline / Request Info */}
                  {declineTargetId === offer.referralId && (
                    <div className="mt-4 p-4 rounded-xl bg-[#EDF2EF] space-y-2.5 max-w-md">
                      <label className="block text-[12.5px] font-medium text-[#111816]">
                        Decline reason
                      </label>
                      <input
                        type="text"
                        value={declineReason}
                        onChange={(e) => setDeclineReason(e.target.value)}
                        className="nhfr-field h-9 px-3 text-[13px]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setDeclineTargetId(null)}
                          className="px-3 py-1.5 text-[12.5px] text-[#43524E]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeclineSubmit(offer.referralId)}
                          className="px-3.5 py-1.5 rounded-full bg-[#111816] text-white text-[12.5px] font-medium"
                        >
                          Confirm decline
                        </button>
                      </div>
                    </div>
                  )}

                  {infoTargetId === offer.referralId && (
                    <div className="mt-4 p-4 rounded-xl bg-[#EDF2EF] space-y-2.5 max-w-md">
                      <label className="block text-[12.5px] font-medium text-[#111816]">
                        Question for referring clinician
                      </label>
                      <input
                        type="text"
                        value={infoNote}
                        onChange={(e) => setInfoNote(e.target.value)}
                        placeholder="e.g., Is latest troponin or echo report available?"
                        className="nhfr-field h-9 px-3 text-[13px]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setInfoTargetId(null)}
                          className="px-3 py-1.5 text-[12.5px] text-[#43524E]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInfoSubmit(offer.referralId)}
                          className="px-3.5 py-1.5 rounded-full bg-[#0D5C54] text-white text-[12.5px] font-medium"
                        >
                          Send question
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Actions Column */}
                <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-2.5 lg:items-end">
                  <button
                    type="button"
                    disabled={isLost || isClaiming}
                    onClick={() => handleAccept(offer.referralId)}
                    className="ts-button !bg-[#0E6B47] w-full sm:w-auto lg:w-52 gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{isClaiming ? 'Claiming...' : 'Accept referral'}</span>
                  </button>
                  <div className="flex gap-2 w-full sm:w-auto lg:w-52">
                    <button
                      type="button"
                      disabled={isLost}
                      onClick={() => {
                        setInfoTargetId(null);
                        setDeclineTargetId(offer.referralId);
                      }}
                      className="ts-button-ghost flex-1 !min-block-size-[2.5rem] !px-3 !text-[12.5px]"
                    >
                      <XCircle className="w-3.5 h-3.5 shrink-0" />
                      Decline
                    </button>
                    <button
                      type="button"
                      disabled={isLost}
                      onClick={() => {
                        setDeclineTargetId(null);
                        setInfoTargetId(offer.referralId);
                      }}
                      className="ts-button-ghost flex-1 !min-block-size-[2.5rem] !px-3 !text-[12.5px]"
                    >
                      <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                      Ask info
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ProviderAssignedPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [cases, setCases] = useState<ReferralSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ referrals: ReferralSummary[] }>('/api/v1/referrals')
      .then((res) => setCases(res.referrals))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="ts-title text-[clamp(1.75rem,3vw,2.35rem)] text-[#111816]">
            Assigned cases
          </h2>
          <p className="text-[14.5px] text-[#43524E] mt-1.5">
            Unlocked clinical records for referrals you claimed or were chosen for directly.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/provider/referrals/new')}
          className="ts-button gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Refer patient</span>
        </button>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-[#667570]">Loading assigned cases...</div>
      ) : cases.length === 0 ? (
        <div className="py-16 text-center space-y-4 border-t border-[#D3DDD9]">
          <p className="text-[15px] text-[#43524E]">No assigned referrals yet.</p>
          <button
            type="button"
            onClick={() => onNavigate('/provider/pool')}
            className="ts-button"
          >
            <span>Open incoming pool</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#D3DDD9] border-t border-[#D3DDD9]">
          {cases.map((c) => (
            <div
              key={c.id}
              className="py-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono tabular-nums text-[12.5px] font-medium text-[#111816]">
                    {c.referralCode}
                  </span>
                  <StatusBadge status={c.status} />
                </div>
                <h3 className="font-display font-semibold text-[18px] text-[#111816]">
                  {c.patient.fullName} ({c.patient.age}y {c.patient.sex})
                </h3>
                <p className="text-[13px] text-[#667570]">
                  {c.specialty} · {c.patient.city} · <span className="font-mono tabular-nums">{c.patient.phone}</span>
                </p>
                <p className="text-[14px] text-[#43524E] line-clamp-2 max-w-[65ch]">{c.triageSummary}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(`/provider/cases/${c.id}`)}
                className="ts-button shrink-0"
              >
                <span>Open workspace</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProviderCaseDetailPage({
  referralId,
  onNavigate,
  onToast,
  onReferPatient,
}: {
  referralId: string;
  onReferPatient: (patientId: string) => void;
  onNavigate: (path: string) => void;
  onToast: (msg: string) => void;
}) {
  const [referral, setReferral] = useState<ReferralSummary | null>(null);
  const [prescriptionUrl, setPrescriptionUrl] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [closureNote, setClosureNote] = useState('');
  const [showClosureForm, setShowClosureForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadCase = () => {
    apiRequest<{ referral: ReferralSummary }>(`/api/v1/referrals/${referralId}`)
      .then((res) => {
        setReferral(res.referral);
        if (res.referral.hasPrescription) {
          apiRequest<{ url: string }>(`/api/v1/referrals/${referralId}/prescription-url`, {
            method: 'POST',
          })
            .then((p) => setPrescriptionUrl(p.url))
            .catch(() => {});
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadCase();
  }, [referralId]);

  const handleMarkAttended = async () => {
    setSaving(true);
    try {
      await apiRequest(`/api/v1/referrals/${referralId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'ATTENDED' }),
      });
      onToast('Patient attendance recorded.');
      loadCase();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest(`/api/v1/referrals/${referralId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'CLOSED',
          closureSummary: closureNote.trim() || 'Patient evaluated and treatment plan shared.',
        }),
      });
      setShowClosureForm(false);
      onToast('Referral closed and outcome summary shared.');
      loadCase();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to close referral.');
    } finally {
      setSaving(false);
    }
  };

  if (!referral) {
    return <div className="p-10 text-center text-sm text-[#667570]">Loading clinical workspace...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate('/provider/assigned')}
            className="mt-1 p-2 rounded-full border border-[#CFDAD5] bg-white text-[#43524E] hover:text-[#111816]"
            aria-label="Back to assigned cases"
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
              Unlocked clinical workspace · {referral.specialty}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {referral.piiUnlocked && (
            <button
              type="button"
              onClick={() => onReferPatient(referral.patient.id)}
              className="ts-button-ghost gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Refer patient</span>
            </button>
          )}
          {(referral.status === 'ACCEPTED' || referral.status === 'PATIENT_SELECTED') && (
            <button
              type="button"
              disabled={saving}
              onClick={handleMarkAttended}
              className="ts-button-ghost"
            >
              Mark attended
            </button>
          )}
          {['ACCEPTED', 'PATIENT_SELECTED', 'ATTENDED'].includes(referral.status) && (
            <button
              type="button"
              onClick={() => setShowClosureForm(true)}
              className="ts-button"
            >
              <span>Close referral</span>
            </button>
          )}
        </div>
      </div>

      {/* Patient & Referring Clinician */}
      <div className="py-7 border-y border-[#D3DDD9] grid grid-cols-1 md:grid-cols-2 gap-8 md:divide-x divide-[#D3DDD9]">
        <div className="space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0E6B47]">
            <UserCheck className="w-4 h-4" />
            Patient details unlocked
          </p>
          <h3 className="font-display font-bold text-[20px] text-[#111816] pt-1">
            {referral.patient.fullName}
          </h3>
          <p className="text-[13.5px] text-[#43524E]">
            {referral.patient.age} years · {referral.patient.sex} · {referral.patient.city}
          </p>
          <p className="text-[13.5px] text-[#111816] font-mono tabular-nums inline-flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-[#667570]" />
            {referral.patient.phone}
          </p>
          {referral.patient.abhaId && (
            <p className="text-[12.5px] text-[#667570] font-mono tabular-nums">
              ABHA ID: {referral.patient.abhaId}
            </p>
          )}
        </div>

        <div className="md:pl-8 space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#43524E]">
            <Stethoscope className="w-4 h-4" />
            Referring clinician
          </p>
          <h3 className="font-display font-bold text-[20px] text-[#111816] pt-1">
            {referral.referringDoctor.fullName}
          </h3>
          <p className="text-[13.5px] text-[#43524E]">
            {referral.referringDoctor.facilityName} · {referral.referringDoctor.city}
          </p>
          {referral.referringDoctor.phone && (
            <p className="text-[13.5px] text-[#111816] font-mono tabular-nums inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#667570]" />
              {referral.referringDoctor.phone}
            </p>
          )}
        </div>
      </div>

      {referral.shortMessage && (
        <div className="bg-[#E5F0EE] rounded-2xl p-5">
          <p className="text-[12.5px] font-semibold text-[#0D5C54] inline-flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4" />
            Message from referring clinician
          </p>
          <p className="mt-1.5 text-[15px] text-[#111816] leading-relaxed">{referral.shortMessage}</p>
        </div>
      )}

      <div className="space-y-6">
        <div>
          <h3 className="font-display font-semibold text-[18px] text-[#111816]">
            Clinical history and findings
          </h3>
          <p className="mt-2 text-[15px] text-[#2B3A36] leading-relaxed">{referral.clinicalNotes}</p>
        </div>

        {prescriptionUrl && (
          <div className="pt-6 border-t border-[#D3DDD9]">
            <p className="text-[13px] font-medium text-[#43524E] mb-3 inline-flex items-center gap-1.5">
              <FileImage className="w-4 h-4 text-[#0D5C54]" />
              Prescription document (15-min signed URL)
            </p>
            <div className="flex flex-col sm:flex-row items-start gap-4">
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                className="rounded-xl overflow-hidden border border-[#D3DDD9] max-w-xs hover:border-[#0D5C54] transition-colors"
              >
                <img
                  src={prescriptionUrl}
                  alt={`Prescription for ${referral.referralCode}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-52 object-cover"
                />
              </button>
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                className="ts-button-ghost"
              >
                Zoom and rotate
              </button>
            </div>
          </div>
        )}

        {referral.closureSummary && (
          <div className="p-5 rounded-2xl bg-[#E6F4ED]/70 border border-[#C3E5D4]">
            <p className="text-[12.5px] font-semibold text-[#0E6B47]">Closed-loop outcome summary</p>
            <p className="mt-1 text-[14.5px] text-[#111816]">{referral.closureSummary}</p>
          </div>
        )}
      </div>

      {showClosureForm && (
        <form
          onSubmit={handleCloseReferral}
          className="bg-white border border-[#D3DDD9] rounded-2xl p-6 space-y-4"
        >
          <h3 className="font-display font-semibold text-[18px] text-[#111816]">
            Submit closure summary
          </h3>
          <textarea
            rows={3}
            value={closureNote}
            onChange={(e) => setClosureNote(e.target.value)}
            placeholder="Summarize diagnosis, treatment plan, procedures, and follow-up for the referring doctor..."
            className="nhfr-field p-3.5"
            required
          />
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowClosureForm(false)}
              className="ts-button-ghost"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="ts-button !bg-[#0E6B47]"
            >
              <span>{saving ? 'Closing...' : 'Complete and close'}</span>
            </button>
          </div>
        </form>
      )}

      {lightboxOpen && prescriptionUrl && (
        <PrescriptionLightbox
          imageUrl={prescriptionUrl}
          referralCode={referral.referralCode}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  );
}
