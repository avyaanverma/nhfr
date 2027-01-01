import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { useLanguage } from '../lib/i18n.tsx';
import type { DirectoryDoctor, ReferralEventItem, ReferralSummary, SystemRules } from '../types/nhfr.ts';

interface VerificationRow {
  role: string;
  doctorId: string;
  fullName: string;
  email: string;
  registrationNumber: string;
  specialty: string;
  subSpecialty: string;
  experienceYears: number;
  city: string;
  verificationStatus: string;
  facilityName: string;
  evidence: {
    documentType: string;
    storagePath: string;
    reviewNotes: string;
  } | null;
}

interface FacilityOption {
  id: string;
  name: string;
  type: string;
  city: string;
  state: string;
  verificationStatus: string;
}

const SPECIALTY_OPTIONS = [
  'Cardiology',
  'Orthopedics',
  'Neurology',
  'Oncology',
  'Pediatrics',
  'Gastroenterology',
  'General Medicine',
];

interface AddDoctorFormState {
  fullName: string;
  email: string;
  phone: string;
  role: 'RECEIVING_DOCTOR' | 'REFERRING_DOCTOR';
  facilityId: string;
  registrationNumber: string;
  specialty: string;
  subSpecialty: string;
  experienceYears: string;
  consultationFeeInr: string;
  city: string;
  acceptingReferrals: boolean;
  verificationStatus: 'VERIFIED' | 'PENDING';
  credentialDocumentType: string;
}

function createInitialDoctorForm(defaultFacility?: FacilityOption): AddDoctorFormState {
  return {
    fullName: '',
    email: '',
    phone: '+91 ',
    role: 'RECEIVING_DOCTOR',
    facilityId: defaultFacility?.id ?? '',
    registrationNumber: '',
    specialty: 'Cardiology',
    subSpecialty: '',
    experienceYears: '8',
    consultationFeeInr: '1000',
    city: defaultFacility?.city ?? '',
    acceptingReferrals: true,
    verificationStatus: 'VERIFIED',
    credentialDocumentType: '',
  };
}

interface AnalyticsData {
  kpis: {
    totalReferrals: number;
    firstToAcceptFillRatePct: number;
    patientFallbackRatePct: number;
    medianAcceptMinutes: number;
    emergencyBypasses: number;
    activeBroadcasts: number;
  };
  auditEvents: ReferralEventItem[];
  complaints: {
    id: string;
    referralId: string | null;
    category: string;
    description: string;
    status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED';
    resolutionNotes: string;
    createdAt: string;
    reporterName: string;
  }[];
}

export function AdminVerificationPage({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useLanguage();
  const [rows, setRows] = useState<VerificationRow[]>([]);
  const [facilitiesList, setFacilitiesList] = useState<FacilityOption[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'VERIFIED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState<AddDoctorFormState>(() => createInitialDoctorForm());

  const load = () => {
    apiRequest<{ verifications: VerificationRow[] }>('/api/v1/admin/verifications')
      .then((res) => setRows(res.verifications))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    apiRequest<{ facilities: FacilityOption[] }>('/api/v1/admin/facilities')
      .then((res) => setFacilitiesList(res.facilities))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!addModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setAddModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [addModalOpen, submitting]);

  const openAddModal = () => {
    setFormError(null);
    setForm(createInitialDoctorForm(facilitiesList[0]));
    setAddModalOpen(true);
  };

  const handleFacilityChange = (facilityId: string) => {
    const selected = facilitiesList.find((f) => f.id === facilityId);
    setForm((prev) => ({
      ...prev,
      facilityId,
      city: selected?.city ?? prev.city,
    }));
  };

  const handleRoleChange = (role: 'RECEIVING_DOCTOR' | 'REFERRING_DOCTOR') => {
    setForm((prev) => ({
      ...prev,
      role,
      acceptingReferrals: role === 'RECEIVING_DOCTOR',
      specialty:
        role === 'REFERRING_DOCTOR' && prev.specialty !== 'General Medicine'
          ? 'General Medicine'
          : role === 'RECEIVING_DOCTOR' && prev.specialty === 'General Medicine'
            ? 'Cardiology'
            : prev.specialty,
    }));
  };

  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.facilityId) {
      setFormError('Please select a facility before adding the doctor.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        role: form.role,
        facilityId: form.facilityId,
        registrationNumber: form.registrationNumber.trim().toUpperCase(),
        specialty: form.specialty,
        subSpecialty: form.subSpecialty.trim(),
        experienceYears: Number(form.experienceYears),
        consultationFeeInr: Number(form.consultationFeeInr),
        city: form.city.trim(),
        acceptingReferrals: form.acceptingReferrals,
        verificationStatus: form.verificationStatus,
        credentialDocumentType: form.credentialDocumentType.trim() || null,
      };
      const res = await apiRequest<{ doctor: { fullName: string; verificationStatus: string } }>(
        '/api/v1/admin/doctors',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      setAddModalOpen(false);
      onToast(
        `${res.doctor.fullName} added (${res.doctor.verificationStatus === 'VERIFIED' ? 'verified & active' : 'pending review'}).`,
      );
      load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to add doctor.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (doctorId: string, action: 'VERIFY' | 'REJECT' | 'SUSPEND') => {
    try {
      await apiRequest('/api/v1/admin/verifications', {
        method: 'PATCH',
        body: JSON.stringify({
          doctorId,
          action,
          reviewNotes:
            action === 'VERIFY'
              ? 'NMC credentials verified via NHFR governance.'
              : 'Action taken by governance admin.',
        }),
      });
      onToast(`Provider status updated (${action}).`);
      load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update verification.');
    }
  };

  const visible = rows.filter((r) => (filter === 'ALL' ? true : r.verificationStatus === filter));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-5 pb-6 border-b border-[#E2D5EA]">
        <div>
          <h2 className="ts-title text-[clamp(1.75rem,3vw,2.35rem)] text-[#3A1C4A]">
            {t('pageTitle.adminVerification')}
          </h2>
          <p className="text-[14.5px] text-[#62317B] mt-1.5">
            Evidence-based credential review before specialists enter broadcast pools.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#F3ECF7] rounded-full">
            {(['ALL', 'PENDING', 'VERIFIED'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                  filter === f ? 'bg-white text-[#3A1C4A]' : 'text-[#62317B]'
                }`}
              >
                {f === 'ALL' ? 'All providers' : f === 'PENDING' ? 'Pending' : 'Verified'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="ts-button gap-1.5"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>Add doctor</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#E2D5EA] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#7C5A8E]">Loading verification queue...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EAE0F0] bg-[#F8F4FA] text-[12px] font-medium text-[#62317B]">
                  <th className="py-3.5 px-5">Clinician & facility</th>
                  <th className="py-3.5 px-4">Registration #</th>
                  <th className="py-3.5 px-4">Specialty & city</th>
                  <th className="py-3.5 px-4">Evidence</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7F4] text-[14px]">
                {visible.map((row) => (
                  <tr key={row.doctorId} className="hover:bg-[#FAF7FC]/80 transition-colors">
                    <td className="py-4 px-5">
                      <p className="font-medium text-[#3A1C4A]">{row.fullName}</p>
                      <p className="text-xs text-[#62317B]">{row.role === 'REFERRING_DOCTOR' ? 'Referring doctor' : 'Receiving doctor'}</p>
                      <p className="text-[12.5px] text-[#7C5A8E]">{row.facilityName}</p>
                    </td>
                    <td className="py-4 px-4 font-mono tabular-nums text-[12.5px] text-[#62317B]">
                      {row.registrationNumber}
                    </td>
                    <td className="py-4 px-4 text-[13px] text-[#62317B]">
                      {row.specialty} · {row.city}
                    </td>
                    <td className="py-4 px-4 text-[12.5px] text-[#62317B] max-w-[220px]">
                      {row.evidence ? (
                        <span className="inline-flex items-center gap-1.5 text-[#62317B]">
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{row.evidence.documentType}</span>
                        </span>
                      ) : (
                        <span className="text-[#9D78B4]">Registry verified</span>
                      )}
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-medium capitalize ${
                          row.verificationStatus === 'VERIFIED'
                            ? 'bg-[#F3E9FA] text-[#62317B]'
                            : row.verificationStatus === 'PENDING'
                              ? 'bg-[#FDF3E3] text-[#9A5508]'
                              : 'bg-[#FCEBEC] text-[#A62626]'
                        }`}
                      >
                        {row.verificationStatus.toLowerCase()}
                      </span>
                    </td>
                    <td className="py-4 px-5 text-right space-x-2 whitespace-nowrap">
                      {row.verificationStatus !== 'VERIFIED' && (
                        <button
                          type="button"
                          onClick={() => handleDecision(row.doctorId, 'VERIFY')}
                          className="px-3.5 py-1.5 rounded-full bg-[#62317B] hover:bg-[#4B2460] text-white text-[12px] font-medium inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verify
                        </button>
                      )}
                      {row.verificationStatus === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => handleDecision(row.doctorId, 'REJECT')}
                          className="px-3.5 py-1.5 rounded-full border border-[#E2D5EA] hover:bg-[#FCEBEC] text-[#A62626] text-[12px] font-medium inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      )}
                      {row.verificationStatus === 'VERIFIED' && (
                        <button
                          type="button"
                          onClick={() => handleDecision(row.doctorId, 'SUSPEND')}
                          className="ts-button-ghost !min-block-size-[2rem] !py-1 !px-3.5 !text-[12px]"
                        >
                          Suspend
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Doctor Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A1C4A]/45 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-doctor-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setAddModalOpen(false);
            }
          }}
        >
          <div className="w-full max-w-2xl bg-white border border-[#E2D5EA] rounded-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-5 border-b border-[#E2D5EA] flex items-center justify-between gap-4 shrink-0">
              <div>
                <h3
                  id="add-doctor-modal-title"
                  className="font-display font-bold text-[19px] text-[#3A1C4A]"
                >
                  Add doctor to NHFR network
                </h3>
                <p className="text-[12.5px] text-[#7C5A8E] mt-0.5">
                  Onboard a verified or pending clinician linked to an accredited facility.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submitting && setAddModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-full text-[#62317B] hover:bg-[#F3ECF7]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDoctor} className="overflow-y-auto p-6 space-y-5">
              {formError && (
                <div className="p-3.5 rounded-xl bg-[#FCEBEC] text-[12.5px] font-medium text-[#A62626]">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="doc-full-name" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    Full name
                  </label>
                  <input
                    id="doc-full-name"
                    type="text"
                    required
                    minLength={2}
                    placeholder="e.g. Dr. Meera Nair"
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="nhfr-field h-10 px-3"
                  />
                </div>

                <div>
                  <label htmlFor="doc-email" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    Email address
                  </label>
                  <input
                    id="doc-email"
                    type="email"
                    required
                    placeholder="dr.name@hospital.in"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="nhfr-field h-10 px-3"
                  />
                </div>

                <div>
                  <label htmlFor="doc-phone" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    Phone number
                  </label>
                  <input
                    id="doc-phone"
                    type="tel"
                    required
                    minLength={7}
                    placeholder="+91 98765 43210"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="nhfr-field h-10 px-3 font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="doc-role" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    Account role
                  </label>
                  <select
                    id="doc-role"
                    value={form.role}
                    onChange={(e) =>
                      handleRoleChange(e.target.value as 'RECEIVING_DOCTOR' | 'REFERRING_DOCTOR')
                    }
                    className="nhfr-field h-10 px-3"
                  >
                    <option value="RECEIVING_DOCTOR">Receiving specialist</option>
                    <option value="REFERRING_DOCTOR">Referring doctor</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-reg" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    Medical registration #
                  </label>
                  <input
                    id="doc-reg"
                    type="text"
                    required
                    minLength={3}
                    placeholder="e.g. DMC-2026-88412"
                    value={form.registrationNumber}
                    onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                    className="nhfr-field h-10 px-3 font-mono uppercase tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="doc-facility" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    Facility
                  </label>
                  <select
                    id="doc-facility"
                    required
                    value={form.facilityId}
                    onChange={(e) => handleFacilityChange(e.target.value)}
                    className="nhfr-field h-10 px-3"
                  >
                    <option value="" disabled>
                      Select facility...
                    </option>
                    {facilitiesList.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} — {f.city} ({f.verificationStatus})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-specialty" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    Specialty
                  </label>
                  <select
                    id="doc-specialty"
                    value={form.specialty}
                    onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                    className="nhfr-field h-10 px-3"
                  >
                    {SPECIALTY_OPTIONS.map((spec) => (
                      <option key={spec} value={spec}>
                        {spec}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-sub-specialty" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    Sub-specialty (optional)
                  </label>
                  <input
                    id="doc-sub-specialty"
                    type="text"
                    placeholder="e.g. Interventional Cardiology"
                    value={form.subSpecialty}
                    onChange={(e) => setForm({ ...form, subSpecialty: e.target.value })}
                    className="nhfr-field h-10 px-3"
                  />
                </div>

                <div>
                  <label htmlFor="doc-exp" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    Experience (years)
                  </label>
                  <input
                    id="doc-exp"
                    type="number"
                    required
                    min={0}
                    max={70}
                    value={form.experienceYears}
                    onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                    className="nhfr-field h-10 px-3 font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="doc-fee" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    Consultation fee (INR)
                  </label>
                  <input
                    id="doc-fee"
                    type="number"
                    required
                    min={0}
                    max={50000}
                    value={form.consultationFeeInr}
                    onChange={(e) => setForm({ ...form, consultationFeeInr: e.target.value })}
                    className="nhfr-field h-10 px-3 font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="doc-city" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    City
                  </label>
                  <input
                    id="doc-city"
                    type="text"
                    required
                    minLength={2}
                    placeholder="e.g. Mumbai"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="nhfr-field h-10 px-3"
                  />
                </div>

                <div>
                  <label htmlFor="doc-status" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    Verification status
                  </label>
                  <select
                    id="doc-status"
                    value={form.verificationStatus}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        verificationStatus: e.target.value as 'VERIFIED' | 'PENDING',
                      })
                    }
                    className="nhfr-field h-10 px-3"
                  >
                    <option value="VERIFIED">Verified & active</option>
                    <option value="PENDING">Pending review</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="doc-evidence" className="block text-[12.5px] font-medium text-[#62317B] mb-1.5">
                    Credential document note (optional)
                  </label>
                  <input
                    id="doc-evidence"
                    type="text"
                    placeholder="e.g. NMC Registration Certificate & MD Degree"
                    value={form.credentialDocumentType}
                    onChange={(e) => setForm({ ...form, credentialDocumentType: e.target.value })}
                    className="nhfr-field h-10 px-3"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2.5 text-[13.5px] text-[#62317B] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={form.acceptingReferrals}
                      onChange={(e) =>
                        setForm({ ...form, acceptingReferrals: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#62317B]"
                    />
                    <span>Available to receive incoming referrals in broadcast pools</span>
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-[#EFE7F4] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setAddModalOpen(false)}
                  className="ts-button-ghost"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="ts-button gap-1.5"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>{submitting ? 'Adding...' : 'Add doctor'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminRulesPage({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useLanguage();
  const [rules, setRules] = useState<SystemRules>({
    default_wave_size: 20,
    wave_escalation_minutes: 5,
    urgent_timeout_minutes: 20,
    routine_timeout_minutes: 120,
    max_prescription_size_mb: 5,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest<{ rules: SystemRules }>('/api/v1/admin/settings')
      .then((res) => setRules(res.rules))
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/v1/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(rules),
      });
      onToast('Platform broadcast & fallback timeout rules saved.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save rules.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="max-w-2xl space-y-8">
      <div>
        <h2 className="ts-title text-[clamp(1.75rem,3vw,2.35rem)] text-[#3A1C4A]">
          {t('pageTitle.adminRules')}
        </h2>
        <p className="text-[14.5px] text-[#62317B] mt-1.5">
          Tune wave fan-out sizing, escalation intervals, and patient-choice fallback deadlines.
        </p>
      </div>

      <div className="pt-7 border-t border-[#E2D5EA] space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-[13px] font-medium text-[#62317B] mb-1.5">
              Default wave size (doctors)
            </label>
            <input
              type="number"
              min={2}
              max={100}
              value={rules.default_wave_size}
              onChange={(e) => setRules({ ...rules, default_wave_size: Number(e.target.value) })}
              className="nhfr-field h-11 px-3.5 font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#62317B] mb-1.5">
              Wave escalation interval (min)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={rules.wave_escalation_minutes}
              onChange={(e) =>
                setRules({ ...rules, wave_escalation_minutes: Number(e.target.value) })
              }
              className="nhfr-field h-11 px-3.5 font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#62317B] mb-1.5">
              Urgent fallback timeout (min)
            </label>
            <input
              type="number"
              min={5}
              max={180}
              value={rules.urgent_timeout_minutes}
              onChange={(e) =>
                setRules({ ...rules, urgent_timeout_minutes: Number(e.target.value) })
              }
              className="nhfr-field h-11 px-3.5 font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#62317B] mb-1.5">
              Routine fallback timeout (min)
            </label>
            <input
              type="number"
              min={15}
              max={720}
              value={rules.routine_timeout_minutes}
              onChange={(e) =>
                setRules({ ...rules, routine_timeout_minutes: Number(e.target.value) })
              }
              className="nhfr-field h-11 px-3.5 font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#62317B] mb-1.5">
              Max prescription size (MB)
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={rules.max_prescription_size_mb}
              onChange={(e) =>
                setRules({ ...rules, max_prescription_size_mb: Number(e.target.value) })
              }
              className="nhfr-field h-11 px-3.5 font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="pt-5 border-t border-[#E2D5EA] flex flex-wrap items-center justify-between gap-4">
          <p className="text-[13px] text-[#7C5A8E]">
            Zero commission and pay-to-rank rules remain enforced across all matching pools.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="ts-button gap-1.5"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save rules'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}

export function AdminAnalyticsPage({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useLanguage();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [eventFilter, setEventFilter] = useState('ALL');

  const load = () => {
    apiRequest<AnalyticsData>('/api/v1/admin/analytics')
      .then(setData)
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleResolveComplaint = async (id: string) => {
    try {
      await apiRequest('/api/v1/admin/complaints', {
        method: 'PATCH',
        body: JSON.stringify({
          complaintId: id,
          status: 'RESOLVED',
          resolutionNotes: 'Reviewed and closed by NHFR Governance Desk.',
        }),
      });
      onToast('Complaint case marked resolved.');
      load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update complaint.');
    }
  };

  if (!data) {
    return <div className="p-10 text-center text-sm text-[#7C5A8E]">Loading network analytics...</div>;
  }

  const filteredEvents = data.auditEvents.filter((e) =>
    eventFilter === 'ALL' ? true : e.eventType === eventFilter,
  );

  return (
    <div className="space-y-10">
      <div>
        <h2 className="ts-title text-[clamp(1.75rem,3vw,2.35rem)] text-[#3A1C4A]">
          {t('pageTitle.adminAnalytics')}
        </h2>
        <p className="text-[14.5px] text-[#62317B] mt-1.5">
          Real-time closed-loop throughput, fallback conversion, and append-only audit trails.
        </p>
      </div>

      {/* Open KPI Strip */}
      <div className="py-7 border-y border-[#E2D5EA] grid grid-cols-2 lg:grid-cols-5 gap-y-6 gap-x-5 lg:divide-x divide-[#E2D5EA]">
        <div className="lg:pr-5">
          <p className="font-mono tabular-nums text-[2rem] font-medium text-[#3A1C4A] leading-none">
            {data.kpis.totalReferrals}
          </p>
          <p className="mt-2 text-[13px] text-[#62317B]">Total referrals</p>
        </div>
        <div className="lg:px-5">
          <p className="font-mono tabular-nums text-[2rem] font-medium text-[#62317B] leading-none">
            {data.kpis.firstToAcceptFillRatePct}%
          </p>
          <p className="mt-2 text-[13px] text-[#62317B]">First-to-accept fill</p>
        </div>
        <div className="lg:px-5">
          <p className="font-mono tabular-nums text-[2rem] font-medium text-[#C86774] leading-none">
            {data.kpis.patientFallbackRatePct}%
          </p>
          <p className="mt-2 text-[13px] text-[#62317B]">Patient fallback</p>
        </div>
        <div className="lg:px-5">
          <p className="font-mono tabular-nums text-[2rem] font-medium text-[#3A1C4A] leading-none">
            {data.kpis.medianAcceptMinutes} <span className="text-[14px] text-[#7C5A8E]">min</span>
          </p>
          <p className="mt-2 text-[13px] text-[#62317B]">Median accept time</p>
        </div>
        <div className="lg:pl-5">
          <p className="font-mono tabular-nums text-[2rem] font-medium text-[#A62626] leading-none">
            {data.kpis.emergencyBypasses}
          </p>
          <p className="mt-2 text-[13px] text-[#62317B]">Emergency bypasses</p>
        </div>
      </div>

      {/* Complaints */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#9A5508]" />
          <h3 className="font-display font-semibold text-[18px] text-[#3A1C4A]">
            Governance and complaint cases
          </h3>
        </div>
        <div className="divide-y divide-[#E2D5EA] border-t border-[#E2D5EA]">
          {data.complaints.map((c) => (
            <div key={c.id} className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="text-[13.5px] font-semibold text-[#3A1C4A]">{c.category}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-medium capitalize ${
                      c.status === 'RESOLVED'
                        ? 'bg-[#F3E9FA] text-[#62317B]'
                        : 'bg-[#FDF3E3] text-[#9A5508]'
                    }`}
                  >
                    {c.status.replace(/_/g, ' ').toLowerCase()}
                  </span>
                </div>
                <p className="text-[14.5px] text-[#4E2662] mt-1">{c.description}</p>
                <p className="text-[12px] text-[#7C5A8E] mt-1">
                  Reporter: {c.reporterName} · {new Date(c.createdAt).toLocaleString()}
                </p>
              </div>
              {c.status !== 'RESOLVED' && (
                <button
                  type="button"
                  onClick={() => handleResolveComplaint(c.id)}
                  className="ts-button !min-block-size-[2.3rem] !text-[12.5px] shrink-0"
                >
                  <span>Mark resolved</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Audit Log */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#62317B]" />
            <h3 className="font-display font-semibold text-[18px] text-[#3A1C4A]">
              Append-only global audit log
            </h3>
          </div>
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="nhfr-field w-auto h-9 px-3 text-[12.5px]"
          >
            <option value="ALL">All event types</option>
            {[
              'CREATED',
              'WAVE_DISPATCHED',
              'ACCEPTED',
              'ACCEPT_ATTEMPT_LOST',
              'DECLINED',
              'PATIENT_FALLBACK_UNLOCKED',
              'PATIENT_SELECTED_DOCTOR',
              'ATTENDED',
              'CLOSED',
              'EMERGENCY_LOGGED',
            ].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white border border-[#E2D5EA] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[#EAE0F0] bg-[#F8F4FA] text-[12px] font-medium text-[#62317B]">
                  <th className="py-3 px-5">Timestamp</th>
                  <th className="py-3 px-4">Event type</th>
                  <th className="py-3 px-4">Actor role</th>
                  <th className="py-3 px-5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7F4]">
                {filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-[#FAF7FC]/70">
                    <td className="py-3 px-5 font-mono tabular-nums text-[12px] text-[#7C5A8E] whitespace-nowrap">
                      {new Date(ev.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-[12px] font-medium text-[#3A1C4A] whitespace-nowrap">
                      {ev.eventType}
                    </td>
                    <td className="py-3 px-4 text-[#62317B] capitalize">
                      {ev.actorRole.replace(/_/g, ' ').toLowerCase()}
                    </td>
                    <td className="py-3 px-5 text-[#62317B]">
                      {Object.entries(ev.metadata || {})
                        .map(([k, v]) => `${k}: ${String(v)}`)
                        .join(' · ') || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

interface AdminReferralRow extends ReferralSummary {
  slaThresholdMinutes: number;
  elapsedMinutes: number;
  isUnassignedActive: boolean;
  isOverdueForAdminAlert: boolean;
}

function formatElapsed(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function AdminReferralsPage({ onToast }: { onToast: (msg: string) => void }) {
  const { t } = useLanguage();
  const [referrals, setReferrals] = useState<AdminReferralRow[]>([]);
  const [doctors, setDoctors] = useState<DirectoryDoctor[]>([]);
  const [doctorListError, setDoctorListError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'OVERDUE' | 'UNASSIGNED' | 'ASSIGNED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [assignTarget, setAssignTarget] = useState<AdminReferralRow | null>(null);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [assignNote, setAssignNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  const loadReferrals = async (showAlertToast = false) => {
    setChecking(true);
    try {
      const res = await apiRequest<{ referrals: AdminReferralRow[]; adminAlertsSent: number }>(
        '/api/v1/admin/referrals',
      );
      setReferrals(res.referrals);
      if (showAlertToast) {
        if (res.adminAlertsSent > 0) {
          onToast(`Sent ${res.adminAlertsSent} new unaccepted referral alert(s) to admins.`);
        } else {
          onToast('Queue refreshed. No new overdue alerts.');
        }
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load referrals.');
    } finally {
      setLoading(false);
      setChecking(false);
    }
  };

  const loadDoctors = () => {
    setDoctorListError(null);
    apiRequest<{ doctors: DirectoryDoctor[] }>('/api/v1/admin/referrals/doctors')
      .then((res) => setDoctors(res.doctors))
      .catch(() => setDoctorListError('Could not load eligible doctors.'));
  };

  useEffect(() => {
    loadReferrals();
    loadDoctors();
  }, []);

  useEffect(() => {
    if (!assignTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setAssignTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [assignTarget, submitting]);

  const openAssignModal = (row: AdminReferralRow) => {
    setAssignError(null);
    setAssignNote('');
    setSelectedDoctorId('');
    setAssignTarget(row);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget) return;
    if (!selectedDoctorId) {
      setAssignError('Please select a verified doctor.');
      return;
    }
    setSubmitting(true);
    setAssignError(null);
    try {
      const res = await apiRequest<{ referral: ReferralSummary }>(
        `/api/v1/admin/referrals/${assignTarget.id}/assign`,
        {
          method: 'POST',
          body: JSON.stringify({
            doctorId: selectedDoctorId,
            note: assignNote.trim(),
          }),
        },
      );
      setAssignTarget(null);
      onToast(
        `${res.referral.referralCode} assigned to ${res.referral.assignedDoctor?.fullName ?? 'selected doctor'}.`,
      );
      await loadReferrals();
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : 'Failed to assign doctor.');
    } finally {
      setSubmitting(false);
    }
  };

  const eligibleDoctors = doctors.filter((doctor) =>
    doctor.id !== assignTarget?.assignedDoctor?.id && doctor.id !== assignTarget?.referringDoctor.id,
  );
  const overdueEmergency = referrals.filter(
    (r) => r.isOverdueForAdminAlert && r.urgency === 'EMERGENCY',
  ).length;
  const overdueRegular = referrals.filter(
    (r) => r.isOverdueForAdminAlert && r.urgency !== 'EMERGENCY',
  ).length;
  const unassignedCount = referrals.filter((r) => r.isUnassignedActive).length;

  const visible = referrals.filter((r) => {
    if (filter === 'OVERDUE') return r.isOverdueForAdminAlert;
    if (filter === 'UNASSIGNED') return r.isUnassignedActive;
    if (filter === 'ASSIGNED') return Boolean(r.assignedDoctor);
    return true;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-5 pb-6 border-b border-[#E2D5EA]">
        <div>
          <h2 className="ts-title text-[clamp(1.75rem,3vw,2.35rem)] text-[#3A1C4A]">
            {t('pageTitle.adminAssignments')}
          </h2>
          <p className="text-[14.5px] text-[#62317B] mt-1.5 max-w-2xl">
            Assign open referrals to verified receiving doctors. The queue checks for unassigned emergency referrals after 30 minutes and regular referrals after 3 hours.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadReferrals(true)}
          disabled={checking}
          className="ts-button-ghost !min-block-size-[2.4rem] !text-[13px] inline-flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
          <span>{checking ? 'Checking...' : 'Check SLA alerts'}</span>
        </button>
      </div>

      {/* SLA Alert Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          className={`rounded-2xl border p-5 ${
            overdueEmergency > 0
              ? 'bg-[#FCEBEC] border-[#EFCFD2]'
              : 'bg-white border-[#E2D5EA]'
          }`}
        >
          <p className="text-[12.5px] font-medium text-[#7C5A8E]">Emergency overdue (30m+)</p>
          <p
            className={`mt-1.5 font-mono tabular-nums text-[28px] font-semibold leading-none ${
              overdueEmergency > 0 ? 'text-[#A62626]' : 'text-[#3A1C4A]'
            }`}
          >
            {overdueEmergency}
          </p>
        </div>
        <div
          className={`rounded-2xl border p-5 ${
            overdueRegular > 0
              ? 'bg-[#FFF7E6] border-[#F0DCAC]'
              : 'bg-white border-[#E2D5EA]'
          }`}
        >
          <p className="text-[12.5px] font-medium text-[#7C5A8E]">Regular overdue (3h+)</p>
          <p
            className={`mt-1.5 font-mono tabular-nums text-[28px] font-semibold leading-none ${
              overdueRegular > 0 ? 'text-[#9A6700]' : 'text-[#3A1C4A]'
            }`}
          >
            {overdueRegular}
          </p>
        </div>
        <div className="rounded-2xl border bg-white border-[#E2D5EA] p-5">
          <p className="text-[12.5px] font-medium text-[#7C5A8E]">Unassigned active referrals</p>
          <p className="mt-1.5 font-mono tabular-nums text-[28px] font-semibold leading-none text-[#62317B]">
            {unassignedCount}
          </p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'ALL', label: `All (${referrals.length})` },
            { id: 'OVERDUE', label: `Overdue alerts (${overdueEmergency + overdueRegular})` },
            { id: 'UNASSIGNED', label: `Unassigned (${unassignedCount})` },
            {
              id: 'ASSIGNED',
              label: `Assigned (${referrals.filter((r) => Boolean(r.assignedDoctor)).length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-colors ${
              filter === tab.id
                ? 'bg-[#3A1C4A] text-white'
                : 'bg-[#F3ECF7] text-[#62317B] hover:bg-[#EAE0F0] hover:text-[#3A1C4A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Referrals Table */}
      <div className="bg-white border border-[#E2D5EA] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-[14px] text-[#7C5A8E]">Loading referrals...</div>
        ) : visible.length === 0 ? (
          <div className="p-8 text-center text-[14px] text-[#7C5A8E]">
            No referrals match this filter.
          </div>
        ) : (
          <div className="divide-y divide-[#EFE7F4]">
            {visible.map((row) => {
              const canAssign = row.status !== 'CLOSED' && row.status !== 'CANCELLED';
              return (
                <div
                  key={row.id}
                  className={`p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    row.isOverdueForAdminAlert
                      ? row.urgency === 'EMERGENCY'
                        ? 'bg-[#FCEBEC]/45'
                        : 'bg-[#FFF7E6]/45'
                      : 'hover:bg-[#FAF7FC]/60'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[13px] font-semibold text-[#3A1C4A]">
                        {row.referralCode}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          row.urgency === 'EMERGENCY'
                            ? 'bg-[#FCEBEC] text-[#A62626]'
                            : row.urgency === 'URGENT'
                              ? 'bg-[#FFF4E0] text-[#9A6700]'
                              : 'bg-[#F3ECF7] text-[#62317B]'
                        }`}
                      >
                        {row.urgency}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F6F1FA] text-[#62317B]">
                        {row.status.replace(/_/g, ' ')}
                      </span>
                      {row.isOverdueForAdminAlert && (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            row.urgency === 'EMERGENCY'
                              ? 'bg-[#A62626] text-white'
                              : 'bg-[#9A6700] text-white'
                          }`}
                        >
                          <AlertTriangle className="w-3 h-3" />
                          <span>
                            {row.urgency === 'EMERGENCY'
                              ? `Alert: > 30m unaccepted (${formatElapsed(row.elapsedMinutes)})`
                              : `Alert: > 3h unaccepted (${formatElapsed(row.elapsedMinutes)})`}
                          </span>
                        </span>
                      )}
                    </div>

                    <p className="text-[14.5px] font-medium text-[#3A1C4A]">
                      {row.patient.fullName || `Patient (${row.patient.age}y ${row.patient.sex})`} &middot;{' '}
                      {row.specialty} &middot; {row.targetCity}
                    </p>
                    <p className="text-[13px] text-[#62317B]">{row.triageSummary}</p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#7C5A8E]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        Elapsed: {formatElapsed(row.elapsedMinutes)} (SLA:{' '}
                        {row.urgency === 'EMERGENCY' ? '30m' : '3h'})
                      </span>
                      <span>From: {row.referringDoctor.fullName}</span>
                      <span>
                        Assigned:{' '}
                        <strong className="font-medium text-[#3A1C4A]">
                          {row.assignedDoctor ? row.assignedDoctor.fullName : 'Unassigned'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {canAssign && (
                    <button
                      type="button"
                      onClick={() => openAssignModal(row)}
                      className="ts-button !min-block-size-[2.35rem] !px-4 !py-2 !text-[13px] shrink-0 self-start lg:self-center inline-flex items-center gap-1.5"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>{row.assignedDoctor ? 'Reassign doctor' : 'Assign doctor'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Assign Doctor Modal */}
      {assignTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A1C4A]/45 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-doctor-title"
          onClick={() => {
            if (!submitting) setAssignTarget(null);
          }}
        >
          <div
            className="w-full max-w-lg bg-white border border-[#D7C7E1] rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#EFE7F4] flex items-center justify-between gap-3">
              <div>
                <h3
                  id="assign-doctor-title"
                  className="font-display font-semibold text-[18px] text-[#3A1C4A]"
                >
                  {assignTarget.assignedDoctor ? 'Reassign doctor' : 'Assign doctor'}
                </h3>
                <p className="text-[12.5px] text-[#7C5A8E] mt-0.5">
                  {assignTarget.referralCode} &middot; {assignTarget.urgency} &middot;{' '}
                  {assignTarget.specialty}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                disabled={submitting}
                aria-label="Close modal"
                className="p-1.5 rounded-full hover:bg-[#F3ECF7] text-[#62317B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="p-6 space-y-4">
              {assignError && (
                <div className="p-3 rounded-xl bg-[#FCEBEC] border border-[#EFCFD2] text-[13px] text-[#8F2828]">
                  {assignError}
                </div>
              )}

              <div>
                <label
                  htmlFor="assign-doctor-select"
                  className="block text-[13px] font-medium text-[#3A1C4A] mb-1.5"
                >
                  Select verified doctor
                </label>
                <select
                  id="assign-doctor-select"
                  value={selectedDoctorId}
                  onChange={(e) => setSelectedDoctorId(e.target.value)}
                  className="w-full rounded-xl border border-[#D7C7E1] bg-white px-3.5 py-2.5 text-[14px] text-[#3A1C4A] focus:outline-none focus:border-[#62317B]"
                  required
                >
                  <option value="" disabled>
                    Choose a doctor...
                  </option>
                  {eligibleDoctors.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.fullName} — {doc.specialty} ({doc.city}, {doc.facilityName})
                    </option>
                  ))}
                </select>
                {doctorListError ? (
                  <p className="mt-2 text-xs text-[#8F2828]" role="alert">
                    {doctorListError}{' '}
                    <button type="button" className="underline" onClick={loadDoctors}>Retry</button>
                  </p>
                ) : eligibleDoctors.length === 0 && (
                  <p className="mt-2 text-xs text-[#7C5A8E]">No eligible doctors available.</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="assign-note-input"
                  className="block text-[13px] font-medium text-[#3A1C4A] mb-1.5"
                >
                  Admin note (optional)
                </label>
                <textarea
                  id="assign-note-input"
                  rows={3}
                  maxLength={400}
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder="Reason for manual assignment or handover instruction..."
                  className="w-full rounded-xl border border-[#D7C7E1] bg-white px-3.5 py-2.5 text-[14px] text-[#3A1C4A] focus:outline-none focus:border-[#62317B]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAssignTarget(null)}
                  disabled={submitting}
                  className="ts-button-ghost !min-block-size-[2.4rem] !text-[13px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !selectedDoctorId}
                  className="ts-button !min-block-size-[2.4rem] !text-[13px]"
                >
                  <span>{submitting ? 'Assigning...' : 'Confirm assignment'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
