import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  Camera,
  Clock,
  FileImage,
  MessageSquare,
  Phone,
  Plus,
  Radio,
  ShieldAlert,
  Trash2,
  UploadCloud,
  UserCheck,
} from 'lucide-react';
import { apiRequest, compressPrescriptionImage } from '../lib/api.ts';
import { useLanguage } from '../lib/i18n.tsx';
import {
  CountdownTimer,
  PrescriptionLightbox,
  StatusBadge,
  UrgencyBadge,
} from '../components/referrals/StatusBadge.tsx';
import type {
  BroadcastMode,
  DirectoryDoctor,
  ReferralEventItem,
  ReferralSummary,
  ReferralUrgency,
} from '../types/nhfr.ts';

interface PatientRecord {
  id: string;
  fullName: string;
  age: number;
  sex: string;
  phone: string;
  city: string;
  abhaId: string | null;
}

type ReferralWorkspace = '/doctor' | '/provider';

export function DoctorDashboardPage({
  onNavigate,
  workspace = '/doctor',
}: {
  onNavigate: (path: string) => void;
  workspace?: ReferralWorkspace;
}) {
  const { t } = useLanguage();
  const [referrals, setReferrals] = useState<ReferralSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const loadReferrals = () => {
    apiRequest<{ referrals: ReferralSummary[] }>('/api/v1/referrals?direction=sent')
      .then((res) => setReferrals(res.referrals))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReferrals();
    const timer = window.setInterval(loadReferrals, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const activeBroadcasts = referrals.filter((r) => r.status === 'BROADCASTING').length;
  const acceptedToday = referrals.filter((r) =>
    ['ACCEPTED', 'PATIENT_SELECTED', 'ATTENDED', 'CLOSED'].includes(r.status),
  ).length;
  const awaitingClosure = referrals.filter((r) =>
    ['ACCEPTED', 'PATIENT_SELECTED', 'ATTENDED'].includes(r.status),
  ).length;

  const acceptTimes = referrals
    .filter((r) => r.acceptedAt)
    .map((r) => (new Date(r.acceptedAt!).getTime() - new Date(r.createdAt).getTime()) / 60_000)
    .sort((a, b) => a - b);
  const medianAcceptMin =
    acceptTimes.length > 0 ? Math.round(acceptTimes[Math.floor(acceptTimes.length / 2)] * 10) / 10 : 12.5;

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="ts-title text-[clamp(1.75rem,3vw,2.35rem)] text-[#3A1C4A]">
            {t(workspace === '/doctor' ? 'pageTitle.doctorDashboard' : 'pageTitle.providerSent')}
          </h2>
          <p className="text-[15px] text-[#62317B] mt-1.5">
            Track live broadcast pools, specialist confirmations, and closed-loop patient outcomes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(`${workspace}/referrals/new`)}
          className="ts-button gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Refer patient</span>
        </button>
      </div>

      {/* Open KPI Strip */}
      <div className="py-7 border-y border-[#E2D5EA] grid grid-cols-2 lg:grid-cols-4 gap-y-6 gap-x-6 lg:divide-x divide-[#E2D5EA]">
        <div className="lg:pr-6">
          <p className="font-mono tabular-nums text-[clamp(1.8rem,2.8vw,2.5rem)] font-medium text-[#9A5508] leading-none">
            {activeBroadcasts}
          </p>
          <p className="mt-2 text-[13.5px] text-[#62317B]">Active broadcasts</p>
        </div>
        <div className="lg:px-6">
          <p className="font-mono tabular-nums text-[clamp(1.8rem,2.8vw,2.5rem)] font-medium text-[#62317B] leading-none">
            {acceptedToday}
          </p>
          <p className="mt-2 text-[13.5px] text-[#62317B]">Accepted / confirmed</p>
        </div>
        <div className="lg:px-6">
          <p className="font-mono tabular-nums text-[clamp(1.8rem,2.8vw,2.5rem)] font-medium text-[#3A1C4A] leading-none">
            {awaitingClosure}
          </p>
          <p className="mt-2 text-[13.5px] text-[#62317B]">Awaiting closure</p>
        </div>
        <div className="lg:pl-6">
          <p className="font-mono tabular-nums text-[clamp(1.8rem,2.8vw,2.5rem)] font-medium text-[#3A1C4A] leading-none">
            {medianAcceptMin} <span className="text-[15px] text-[#7C5A8E]">min</span>
          </p>
          <p className="mt-2 text-[13.5px] text-[#62317B]">Median accept time</p>
        </div>
      </div>

      {/* Outbound Referrals Ledger */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display font-semibold text-[18px] text-[#3A1C4A]">
            Outbound referrals
          </h3>
          <span className="text-[12.5px] font-mono tabular-nums text-[#7C5A8E]">
            {referrals.length} records
          </span>
        </div>

        <div className="bg-white border border-[#E2D5EA] rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#7C5A8E]">Loading referrals...</div>
          ) : referrals.length === 0 ? (
            <div className="p-12 text-center space-y-4">
              <p className="text-[15px] text-[#62317B]">No referrals initiated yet.</p>
              <button
                type="button"
                onClick={() => onNavigate(`${workspace}/referrals/new`)}
                className="ts-button !min-block-size-[2.5rem] !text-[13.5px]"
              >
                <span>Create first referral</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EAE0F0] bg-[#F8F4FA] text-[12px] font-medium text-[#62317B]">
                    <th className="py-3.5 px-5">Code</th>
                    <th className="py-3.5 px-4">Patient</th>
                    <th className="py-3.5 px-4">Specialty</th>
                    <th className="py-3.5 px-4">Urgency</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Broadcast / timer</th>
                    <th className="py-3.5 px-4">Assigned specialist</th>
                    <th className="py-3.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE7F4] text-[14px]">
                  {referrals.map((r) => (
                    <tr key={r.id} className="hover:bg-[#FAF7FC]/80 transition-colors">
                      <td className="py-4 px-5 font-mono tabular-nums text-[12.5px] font-medium text-[#3A1C4A] whitespace-nowrap">
                        {r.referralCode}
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-medium text-[#3A1C4A]">{r.patient.fullName}</p>
                        <p className="text-[12px] text-[#7C5A8E]">
                          {r.patient.age}
                          {r.patient.sex[0]} · {r.patient.city}
                        </p>
                      </td>
                      <td className="py-4 px-4 text-[#62317B]">{r.specialty}</td>
                      <td className="py-4 px-4">
                        <UrgencyBadge urgency={r.urgency} />
                      </td>
                      <td className="py-4 px-4">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="py-4 px-4 text-[12.5px] text-[#62317B]">
                        {r.status === 'BROADCASTING' ? (
                          <div className="space-y-0.5">
                            <CountdownTimer deadlineIso={r.responseDeadlineAt} compact />
                            <p className="text-[#7C5A8E]">
                              Wave {r.currentWave} · {r.offerStats.notified} notified ·{' '}
                              {r.offerStats.viewed} viewed
                            </p>
                          </div>
                        ) : r.status === 'EMERGENCY_BYPASS' ? (
                          <span className="text-[#A62626] font-medium">Direct handover</span>
                        ) : (
                          <span className="text-[#7C5A8E]">
                            {r.offerStats.notified} notified · {r.offerStats.declined} declined
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-[13px]">
                        {r.assignedDoctor ? (
                          <div>
                            <p className="font-medium text-[#3A1C4A]">{r.assignedDoctor.fullName}</p>
                            <p className="text-[12px] text-[#7C5A8E] truncate max-w-[180px]">
                              {r.assignedDoctor.facilityName}
                            </p>
                          </div>
                        ) : (
                          <span className="text-[#9D78B4]">Pending confirmation</span>
                        )}
                      </td>
                      <td className="py-4 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => onNavigate(`${workspace}/referrals/${r.id}`)}
                          className="ts-button-ghost !min-block-size-[2.1rem] !py-1 !px-3.5 !text-[12.5px]"
                        >
                          Open room
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function NewReferralPage({
  onNavigate,
  onToast,
  workspace = '/doctor',
  doctorId,
  initialPatientId,
}: {
  workspace?: ReferralWorkspace;
  doctorId?: string | null;
  initialPatientId?: string | null;
  onNavigate: (path: string) => void;
  onToast: (msg: string) => void;
}) {
  const { t } = useLanguage();
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [doctors, setDoctors] = useState<DirectoryDoctor[]>([]);
  const [patientMode, setPatientMode] = useState<'existing' | 'id' | 'new'>(initialPatientId ? 'existing' : 'id');
  const [sharedPatientId, setSharedPatientId] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState(initialPatientId ?? '');
  const [newPatient, setNewPatient] = useState({
    fullName: '',
    age: 42,
    sex: 'MALE' as 'MALE' | 'FEMALE' | 'OTHER',
    phone: '+91-',
    city: 'Bengaluru',
    abhaId: '',
  });
  const [consentGiven, setConsentGiven] = useState(false);

  const [specialty, setSpecialty] = useState('Cardiology');
  const [urgency, setUrgency] = useState<ReferralUrgency>('URGENT');
  const [triageSummary, setTriageSummary] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [shortMessage, setShortMessage] = useState('');

  const [prescriptionPreview, setPrescriptionPreview] = useState<string | null>(null);
  const [prescriptionMime, setPrescriptionMime] = useState<'image/jpeg' | 'image/png' | 'image/webp' | null>(null);
  const [prescriptionSizeLabel, setPrescriptionSizeLabel] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [targetCity, setTargetCity] = useState('Bengaluru');
  const [targetRadiusKm, setTargetRadiusKm] = useState(35);
  const [broadcastMode, setBroadcastMode] = useState<BroadcastMode>('WAVE_BASED');
  const [waveSize, setWaveSize] = useState(20);
  const [manualDoctorIds, setManualDoctorIds] = useState<string[]>([]);
  const [timeoutSeconds, setTimeoutSeconds] = useState(1200);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ patients: PatientRecord[] }>('/api/v1/patients')
      .then((res) => {
        setPatients(res.patients);
        setSelectedPatientId((selected) => selected || res.patients[0]?.id || '');
      })
      .catch(() => {});
    apiRequest<{ doctors: DirectoryDoctor[] }>('/api/v1/public/directory')
      .then((res) => setDoctors(res.doctors.filter((doctor) => doctor.id !== doctorId)))
      .catch(() => {});
  }, [doctorId]);

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressPrescriptionImage(file);
      setPrescriptionPreview(compressed.base64);
      setPrescriptionMime(compressed.mimeType);
      setPrescriptionSizeLabel(`${Math.round(compressed.sizeBytes / 1024)} KB`);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to process prescription image.');
    }
  };

  const matchingPool = doctors.filter((d) => {
    if (d.specialty !== specialty) return false;
    if (targetCity !== 'All India' && targetRadiusKm < 500) {
      return d.city.toLowerCase() === targetCity.toLowerCase();
    }
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!consentGiven) {
      setFormError('Explicit patient consent must be confirmed before creating a referral.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...(patientMode === 'new'
          ? { newPatient }
          : { patientId: patientMode === 'id' ? sharedPatientId.trim() : selectedPatientId }),
        consentGiven: true as const,
        specialty,
        urgency,
        triageSummary,
        clinicalNotes,
        shortMessage: shortMessage.trim() || null,
        prescriptionImageBase64: prescriptionPreview,
        prescriptionMimeType: prescriptionMime,
        targetCity,
        targetRadiusKm,
        broadcastMode,
        waveSize,
        manualDoctorIds: broadcastMode === 'MANUAL_POOL' ? manualDoctorIds : undefined,
        timeoutSeconds,
      };
      const res = await apiRequest<{ referral: ReferralSummary }>('/api/v1/referrals', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onToast(
        urgency === 'EMERGENCY'
          ? `Emergency bypass logged (${res.referral.referralCode}). Proceed with immediate handover.`
          : `Referral ${res.referral.referralCode} broadcast to ${res.referral.totalNotifiedCount} verified specialists.`,
      );
      onNavigate(`${workspace}/referrals/${res.referral.id}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to submit referral.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-10">
      <div className="flex items-start gap-4">
        <button
          type="button"
          onClick={() => onNavigate(workspace === '/doctor' ? '/doctor/dashboard' : '/provider/sent')}
          className="mt-1 p-2 rounded-full border border-[#D7C7E1] bg-white text-[#62317B] hover:text-[#3A1C4A] hover:bg-[#F3ECF7] transition-colors"
          aria-label="Back to dashboard"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h2 className="ts-title text-[clamp(1.6rem,2.8vw,2.2rem)] text-[#3A1C4A]">
            {t('pageTitle.doctorNew')}
          </h2>
          <p className="text-[14.5px] text-[#62317B] mt-1">
            Anonymized triage broadcasts first. Patient details and prescription unlock strictly for the claiming specialist.
          </p>
        </div>
      </div>

      {/* Patient & Consent */}
      <section className="pt-7 border-t border-[#E2D5EA] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display font-semibold text-[18px] text-[#3A1C4A]">
            Patient and explicit consent
          </h3>
          <div className="inline-flex items-center gap-1 p-1 bg-[#F3ECF7] rounded-full">
            <button
              type="button"
              onClick={() => setPatientMode('id')}
              className={`px-3.5 py-1 text-[12.5px] font-medium rounded-full transition-colors ${
                patientMode === 'id' ? 'bg-white text-[#3A1C4A]' : 'text-[#62317B]'
              }`}
            >
              Patient ID
            </button>
            <button
              type="button"
              disabled={patients.length === 0}
              onClick={() => setPatientMode('existing')}
              className={`px-3.5 py-1 text-[12.5px] font-medium rounded-full transition-colors ${
                patientMode === 'existing' ? 'bg-white text-[#3A1C4A]' : 'text-[#62317B]'
              }`}
            >
              Existing patient
            </button>
            <button
              type="button"
              onClick={() => setPatientMode('new')}
              className={`px-3.5 py-1 text-[12.5px] font-medium rounded-full transition-colors ${
                patientMode === 'new' ? 'bg-white text-[#3A1C4A]' : 'text-[#62317B]'
              }`}
            >
              New patient
            </button>
          </div>
        </div>

        {patientMode === 'id' ? (
          <label className="block text-[13px] font-medium text-[#62317B]">
            Patient ID shared with you
            <input
              type="text"
              value={sharedPatientId}
              onChange={(event) => setSharedPatientId(event.target.value)}
              className="nhfr-field h-11 px-3.5 mt-1.5"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
          </label>
        ) : patientMode === 'existing' ? (
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="nhfr-field h-11 px-3.5"
            required
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} ({p.age}y {p.sex}, {p.city}) — ABHA {p.abhaId || 'N/A'}
              </option>
            ))}
          </select>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Patient full name"
              value={newPatient.fullName}
              onChange={(e) => setNewPatient({ ...newPatient, fullName: e.target.value })}
              className="nhfr-field h-11 px-3.5"
              required
            />
            <input
              type="number"
              placeholder="Age"
              value={newPatient.age}
              onChange={(e) => setNewPatient({ ...newPatient, age: Number(e.target.value) })}
              className="nhfr-field h-11 px-3.5"
              required
            />
            <select
              value={newPatient.sex}
              onChange={(e) =>
                setNewPatient({ ...newPatient, sex: e.target.value as 'MALE' | 'FEMALE' | 'OTHER' })
              }
              className="nhfr-field h-11 px-3.5"
            >
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
            <input
              type="text"
              placeholder="Phone (+91-...)"
              value={newPatient.phone}
              onChange={(e) => setNewPatient({ ...newPatient, phone: e.target.value })}
              className="nhfr-field h-11 px-3.5"
              required
            />
            <input
              type="text"
              placeholder="City"
              value={newPatient.city}
              onChange={(e) => setNewPatient({ ...newPatient, city: e.target.value })}
              className="nhfr-field h-11 px-3.5"
              required
            />
            <input
              type="text"
              placeholder="ABHA ID (optional)"
              value={newPatient.abhaId}
              onChange={(e) => setNewPatient({ ...newPatient, abhaId: e.target.value })}
              className="nhfr-field h-11 px-3.5"
            />
          </div>
        )}

        <label className="flex items-start gap-3 p-4 rounded-xl bg-[#F6F1FA] cursor-pointer">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => setConsentGiven(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#62317B]"
          />
          <span className="text-[13px] text-[#4E2662] leading-relaxed">
            <strong>Patient consent recorded:</strong> Patient or authorized representative consents to sharing an anonymized triage summary during broadcast and unlocking full clinical notes and prescription solely for the confirmed receiving specialist.
          </span>
        </label>
      </section>

      {/* Clinical Details & Urgency */}
      <section className="pt-7 border-t border-[#E2D5EA] space-y-5">
        <h3 className="font-display font-semibold text-[18px] text-[#3A1C4A]">
          Specialty and urgency
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[13px] font-medium text-[#62317B] mb-1.5">
              Target specialty
            </label>
            <select
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="nhfr-field h-11 px-3.5"
            >
              {['Cardiology', 'Orthopedics', 'Neurology', 'Oncology', 'Pediatrics', 'Gastroenterology'].map(
                (s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ),
              )}
            </select>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#62317B] mb-1.5">
              Clinical urgency
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F3ECF7] rounded-full">
              {(['ROUTINE', 'URGENT', 'EMERGENCY'] as ReferralUrgency[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setUrgency(u);
                    if (u === 'URGENT') setTimeoutSeconds(1200);
                    if (u === 'ROUTINE') setTimeoutSeconds(7200);
                  }}
                  className={`py-2 px-2 rounded-full text-[12px] font-semibold transition-colors whitespace-nowrap ${
                    urgency === u
                      ? u === 'EMERGENCY'
                        ? 'bg-[#A62626] text-white'
                        : 'bg-[#3A1C4A] text-white'
                      : 'text-[#62317B] hover:text-[#3A1C4A]'
                  }`}
                >
                  {u === 'ROUTINE' ? 'Routine' : u === 'URGENT' ? 'Urgent' : 'Emergency'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-medium text-[#62317B] mb-1.5">
            Anonymized triage summary (visible to pool, no name or phone)
          </label>
          <input
            type="text"
            value={triageSummary}
            onChange={(e) => setTriageSummary(e.target.value)}
            placeholder="e.g., 46M, exertional chest tightness, 12-lead ECG attached, needs cardiology eval"
            className="nhfr-field h-11 px-3.5"
            required
          />
        </div>

        <div>
          <label className="block text-[13px] font-medium text-[#62317B] mb-1.5">
            Full clinical notes (unlocked only after acceptance)
          </label>
          <textarea
            rows={3}
            value={clinicalNotes}
            onChange={(e) => setClinicalNotes(e.target.value)}
            placeholder="Detailed history, vitals, investigations, and clinical indication for referral..."
            className="nhfr-field p-3.5"
            required
          />
        </div>
      </section>

      {/* Prescription Image & Optional Message */}
      <section className="pt-7 border-t border-[#E2D5EA] space-y-5">
        <h3 className="font-display font-semibold text-[18px] text-[#3A1C4A]">
          Prescription document and note
        </h3>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileSelected}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelected}
            className="hidden"
          />

          {!prescriptionPreview ? (
            <div className="border border-dashed border-[#B99DC9] rounded-2xl p-8 text-center bg-white">
              <UploadCloud className="w-7 h-7 text-[#7C5A8E] mx-auto mb-2.5" />
              <p className="text-[14.5px] font-medium text-[#3A1C4A]">
                Upload or capture a clear photo of the prescription
              </p>
              <p className="text-[12.5px] text-[#7C5A8E] mt-1">
                JPEG, PNG, or WebP up to 5 MB. Compressed automatically and never shown to unchosen doctors.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="ts-button-ghost !min-block-size-[2.35rem] !text-[13px]"
                >
                  <FileImage className="w-4 h-4" />
                  Choose image
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="ts-button-ghost !min-block-size-[2.35rem] !text-[13px]"
                >
                  <Camera className="w-4 h-4" />
                  Capture camera
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#E2D5EA] rounded-2xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <img
                  src={prescriptionPreview}
                  alt="Prescription preview"
                  className="w-16 h-20 object-cover rounded-lg border border-[#E2D5EA] bg-white shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[14.5px] font-medium text-[#3A1C4A]">Prescription attached</p>
                  <p className="text-[12px] font-mono tabular-nums text-[#7C5A8E] mt-0.5">
                    JPEG · {prescriptionSizeLabel}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="ts-button-ghost !min-block-size-[2.1rem] !py-1 !px-3.5 !text-[12.5px]"
                >
                  Retake
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPrescriptionPreview(null);
                    setPrescriptionMime(null);
                  }}
                  className="p-2 rounded-full border border-[#E2D5EA] bg-white text-[#A62626] hover:bg-[#FCEBEC]"
                  aria-label="Remove prescription image"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
          {uploadError && <p className="mt-2 text-[12.5px] text-[#A62626]">{uploadError}</p>}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[13px] font-medium text-[#62317B]">
              Optional short message to receiving specialist
            </label>
            <span className="text-[12px] font-mono tabular-nums text-[#7C5A8E]">
              {shortMessage.length} / 500
            </span>
          </div>
          <textarea
            rows={2}
            maxLength={500}
            value={shortMessage}
            onChange={(e) => setShortMessage(e.target.value)}
            placeholder="Drug allergies, preferred slot, or key vitals..."
            className="nhfr-field p-3.5"
          />
        </div>
      </section>

      {/* Broadcast Targeting */}
      {urgency !== 'EMERGENCY' && (
        <section className="pt-7 border-t border-[#E2D5EA] space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display font-semibold text-[18px] text-[#3A1C4A]">
              Broadcast targeting
            </h3>
            <span className="text-[13px] font-medium text-[#62317B]">
              Matches {matchingPool.length} verified {specialty} specialists
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[13px] font-medium text-[#62317B] mb-1.5">Target city</label>
              <select
                value={targetCity}
                onChange={(e) => setTargetCity(e.target.value)}
                className="nhfr-field h-11 px-3.5"
              >
                {['Bengaluru', 'Mumbai', 'New Delhi', 'Hyderabad', 'All India'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#62317B] mb-1.5">
                Radius: <span className="font-mono tabular-nums">{targetRadiusKm >= 500 ? 'All India' : `${targetRadiusKm} km`}</span>
              </label>
              <input
                type="range"
                min={5}
                max={500}
                step={5}
                value={targetRadiusKm}
                onChange={(e) => setTargetRadiusKm(Number(e.target.value))}
                className="w-full accent-[#62317B] mt-3"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#62317B] mb-1.5">
                Fallback timer
              </label>
              <select
                value={timeoutSeconds}
                onChange={(e) => setTimeoutSeconds(Number(e.target.value))}
                className="nhfr-field h-11 px-3.5"
              >
                <option value={45}>Demo fast-forward: 45 sec</option>
                <option value={900}>15 minutes</option>
                <option value={1200}>20 minutes (urgent default)</option>
                <option value={1800}>30 minutes</option>
                <option value={7200}>2 hours (routine default)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {[
              { id: 'ALL_MATCHING' as BroadcastMode, label: 'All matching', sub: 'Notify entire pool at once' },
              { id: 'WAVE_BASED' as BroadcastMode, label: 'Wave escalation', sub: 'Nearest wave first, every 5 min' },
              { id: 'MANUAL_POOL' as BroadcastMode, label: 'Manual pool', sub: 'Pick specific specialists' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setBroadcastMode(m.id)}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  broadcastMode === m.id
                    ? 'border-[#62317B] bg-[#F2E7F9]/70'
                    : 'border-[#E2D5EA] bg-white hover:bg-[#F6F1FA]/60'
                }`}
              >
                <p className="text-[13.5px] font-semibold text-[#3A1C4A]">{m.label}</p>
                <p className="text-[12px] text-[#7C5A8E] mt-0.5">{m.sub}</p>
              </button>
            ))}
          </div>

          {broadcastMode === 'WAVE_BASED' && (
            <div className="flex items-center gap-3 text-[13px] text-[#62317B]">
              <span>Wave 1 batch size:</span>
              <input
                type="number"
                min={1}
                max={100}
                value={waveSize}
                onChange={(e) => setWaveSize(Number(e.target.value))}
                className="nhfr-field w-20 h-9 px-2.5 font-mono tabular-nums"
              />
              <span>specialists per wave</span>
            </div>
          )}

          {broadcastMode === 'MANUAL_POOL' && (
            <div className="bg-white border border-[#E2D5EA] rounded-xl p-3.5 max-h-48 overflow-y-auto space-y-2">
              {doctors.map((d) => (
                <label key={d.id} className="flex items-center gap-2.5 text-[13px] text-[#62317B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={manualDoctorIds.includes(d.id)}
                    onChange={(e) => {
                      if (e.target.checked) setManualDoctorIds([...manualDoctorIds, d.id]);
                      else setManualDoctorIds(manualDoctorIds.filter((id) => id !== d.id));
                    }}
                    className="accent-[#62317B]"
                  />
                  <span className="font-medium text-[#3A1C4A]">{d.fullName}</span>
                  <span className="text-[#7C5A8E]">
                    ({d.specialty} · {d.facilityName})
                  </span>
                </label>
              ))}
            </div>
          )}
        </section>
      )}

      {formError && (
        <div className="p-4 rounded-xl bg-[#FCEBEC] text-[#A62626] text-[13px] font-medium">
          {formError}
        </div>
      )}

      {urgency === 'EMERGENCY' ? (
        <div className="bg-[#FCEBEC] border border-[#EFCFD2] rounded-2xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-[#A62626] shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display font-semibold text-[17px] text-[#7E1B1B]">
                Emergency bypass active
              </h3>
              <p className="text-[13px] text-[#8F2828] mt-1 leading-relaxed">
                Emergency referrals skip broadcast queues and timers. Proceed with direct ER handover and record the transfer below.
              </p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12.5px] text-[#7E1B1B]">
                {doctors.slice(0, 4).map((d) => (
                  <div key={d.id} className="flex items-center gap-2 bg-white/80 px-3 py-2 rounded-lg">
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate font-medium">{d.facilityName}:</span>
                    <span className="font-mono tabular-nums font-semibold">{d.emergencyPhone}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="ts-button !bg-[#A62626]"
            >
              <span>{submitting ? 'Logging bypass...' : 'Log emergency handover'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="pt-4 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => onNavigate(workspace === '/doctor' ? '/doctor/dashboard' : '/provider/sent')}
            className="ts-button-ghost"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="ts-button gap-2"
          >
            <Radio className="w-4 h-4" />
            <span>{submitting ? 'Broadcasting...' : 'Broadcast referral'}</span>
          </button>
        </div>
      )}
    </form>
  );
}

export function LiveBroadcastRoomPage({
  referralId,
  onNavigate,
  onToast,
  workspace = '/doctor',
}: {
  referralId: string;
  workspace?: ReferralWorkspace;
  onNavigate: (path: string) => void;
  onToast: (msg: string) => void;
}) {
  const { t } = useLanguage();
  const [referral, setReferral] = useState<ReferralSummary | null>(null);
  const [events, setEvents] = useState<ReferralEventItem[]>([]);
  const [prescriptionUrl, setPrescriptionUrl] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [simulating, setSimulating] = useState(false);

  const loadDetail = () => {
    apiRequest<{ referral: ReferralSummary; events: ReferralEventItem[] }>(
      `/api/v1/referrals/${referralId}`,
    )
      .then((res) => {
        setReferral(res.referral);
        setEvents(res.events);
        if (res.referral.hasPrescription && !prescriptionUrl) {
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
    loadDetail();
    const timer = window.setInterval(loadDetail, 4000);
    return () => window.clearInterval(timer);
  }, [referralId]);

  const handleSimulateTimeout = async () => {
    setSimulating(true);
    try {
      await apiRequest(`/api/v1/referrals/${referralId}/simulate-timeout`, { method: 'POST' });
      onToast('Broadcast window expired. Patient-choice fallback is now open.');
      loadDetail();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to simulate timeout.');
    } finally {
      setSimulating(false);
    }
  };

  if (!referral) {
    return <div className="p-10 text-center text-sm text-[#7C5A8E]">Loading live broadcast room...</div>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate(workspace === '/doctor' ? '/doctor/dashboard' : '/provider/sent')}
            className="mt-1 p-2 rounded-full border border-[#D7C7E1] bg-white text-[#62317B] hover:text-[#3A1C4A]"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="font-display font-bold text-[22px] text-[#3A1C4A] font-mono tabular-nums">
                {referral.referralCode}
              </h2>
              <StatusBadge status={referral.status} />
              <UrgencyBadge urgency={referral.urgency} />
            </div>
            <p className="text-[13.5px] text-[#62317B] mt-1">
              {referral.specialty} · {referral.patient.fullName} ({referral.patient.age}y {referral.patient.sex},{' '}
              {referral.patient.city})
            </p>
          </div>
        </div>

        {referral.status === 'BROADCASTING' && (
          <div className="flex flex-wrap items-center gap-3 bg-[#FDF3E3] rounded-full pl-4 pr-1.5 py-1.5">
            <Clock className="w-4 h-4 text-[#9A5508]" />
            <span className="text-[13px] text-[#7A4306]">
              Fallback in <CountdownTimer deadlineIso={referral.responseDeadlineAt} onExpire={loadDetail} />
            </span>
            <button
              type="button"
              onClick={handleSimulateTimeout}
              disabled={simulating}
              className="px-3.5 py-1.5 rounded-full bg-[#C86774] hover:bg-[#A84E5A] text-white text-[12px] font-medium whitespace-nowrap transition-colors"
            >
              {simulating ? 'Updating...' : 'Simulate timeout'}
            </button>
          </div>
        )}
      </div>

      {/* Live Funnel Strip */}
      <div className="py-6 border-y border-[#E2D5EA] grid grid-cols-2 lg:grid-cols-4 gap-6 lg:divide-x divide-[#E2D5EA]">
        <div className="lg:pr-6">
          <p className="font-mono tabular-nums text-[2rem] font-medium text-[#3A1C4A] leading-none">
            {referral.offerStats.notified}
          </p>
          <p className="mt-1.5 text-[13px] text-[#62317B]">Doctors notified</p>
        </div>
        <div className="lg:px-6">
          <p className="font-mono tabular-nums text-[2rem] font-medium text-[#62317B] leading-none">
            {referral.offerStats.viewed}
          </p>
          <p className="mt-1.5 text-[13px] text-[#62317B]">Offers viewed</p>
        </div>
        <div className="lg:px-6">
          <p className="font-mono tabular-nums text-[2rem] font-medium text-[#62317B] leading-none">
            {referral.offerStats.declined}
          </p>
          <p className="mt-1.5 text-[13px] text-[#62317B]">Declined</p>
        </div>
        <div className="lg:pl-6">
          <p className="font-mono tabular-nums text-[2rem] font-medium text-[#9A5508] leading-none">
            {referral.offerStats.infoRequested}
          </p>
          <p className="mt-1.5 text-[13px] text-[#62317B]">Info requested</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-8">
          {referral.assignedDoctor ? (
            <div className="bg-[#F3E9FA]/65 border border-[#B97DDC] rounded-2xl p-6 space-y-2">
              <div className="flex items-center gap-2 text-[#62317B] text-[13px] font-semibold">
                <UserCheck className="w-4 h-4" />
                Receiving specialist confirmed
              </div>
              <h3 className="font-display font-bold text-[20px] text-[#3A1C4A]">
                {referral.assignedDoctor.fullName}
              </h3>
              <p className="text-[14px] text-[#4E2662]">
                {referral.assignedDoctor.specialty} · {referral.assignedDoctor.facilityName}
              </p>
              <p className="text-[13px] text-[#62317B]">
                {referral.assignedDoctor.facilityAddress} ·{' '}
                <span className="font-mono tabular-nums">{referral.assignedDoctor.phone}</span>
              </p>
              {referral.closureSummary && (
                <div className="mt-3 pt-3 border-t border-[#B97DDC]">
                  <p className="text-[12.5px] font-semibold text-[#62317B]">Outcome summary</p>
                  <p className="text-[14px] text-[#3A1C4A] mt-1">{referral.closureSummary}</p>
                </div>
              )}
            </div>
          ) : referral.status === 'PATIENT_CHOICE_OPEN' ? (
            <div className="bg-[#FFF0EE] border border-[#FFC8C4] rounded-2xl p-6">
              <p className="text-[15px] font-semibold text-[#62317B]">
                Patient-choice fallback unlocked
              </p>
              <p className="text-[13.5px] text-[#7B3F4A] mt-1">
                Zero specialists confirmed before the deadline. The patient can now choose their preferred verified specialist directly in the Patient Portal.
              </p>
            </div>
          ) : null}

          <div className="space-y-5">
            <h3 className="font-display font-semibold text-[18px] text-[#3A1C4A]">
              Clinical package
            </h3>
            <div className="space-y-4 divide-y divide-[#EFE7F4]">
              <div className="pt-1">
                <p className="text-[12.5px] text-[#7C5A8E]">Anonymized broadcast summary</p>
                <p className="text-[15px] text-[#3A1C4A] mt-1">{referral.triageSummary}</p>
              </div>
              <div className="pt-4">
                <p className="text-[12.5px] text-[#7C5A8E]">Full clinical notes</p>
                <p className="text-[15px] text-[#3A1C4A] mt-1 leading-relaxed">{referral.clinicalNotes}</p>
              </div>
              {referral.shortMessage && (
                <div className="pt-4">
                  <p className="text-[12.5px] text-[#62317B] font-medium inline-flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    Message to receiving specialist
                  </p>
                  <p className="text-[15px] text-[#3A1C4A] mt-1">{referral.shortMessage}</p>
                </div>
              )}
              {prescriptionUrl && (
                <div className="pt-4">
                  <p className="text-[12.5px] text-[#7C5A8E] mb-2.5">
                    Prescription image (signed access)
                  </p>
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    className="rounded-xl overflow-hidden border border-[#E2D5EA] block max-w-xs hover:border-[#62317B] transition-colors"
                  >
                    <img
                      src={prescriptionUrl}
                      alt={`Prescription for ${referral.referralCode}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-cover"
                    />
                    <span className="block py-2 px-3 bg-white border-t border-[#EFE7F4] text-[12.5px] font-medium text-[#62317B] text-left">
                      Open lightbox viewer
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Audit Timeline */}
        <aside className="lg:col-span-5 lg:border-l border-[#E2D5EA] lg:pl-8">
          <h3 className="font-display font-semibold text-[18px] text-[#3A1C4A] mb-5">
            Audit timeline
          </h3>
          <ol className="space-y-5">
            {events.map((ev) => (
              <li key={ev.id} className="relative pl-5 border-l border-[#D7C7E1]">
                <span className="absolute -left-[5px] top-1.5 w-[9px] h-[9px] rounded-full bg-[#62317B]" />
                <p className="text-[13.5px] font-medium text-[#3A1C4A] capitalize">
                  {ev.eventType.replace(/_/g, ' ').toLowerCase()}
                </p>
                <p className="text-[11.5px] font-mono tabular-nums text-[#7C5A8E] mt-0.5">
                  {new Date(ev.createdAt).toLocaleString()} · {ev.actorRole.replace(/_/g, ' ').toLowerCase()}
                </p>
                {Object.keys(ev.metadata || {}).length > 0 && (
                  <p className="text-[12.5px] text-[#62317B] mt-1">
                    {Object.entries(ev.metadata)
                      .map(([k, v]) => `${k}: ${String(v)}`)
                      .join(' · ')}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </aside>
      </div>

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
