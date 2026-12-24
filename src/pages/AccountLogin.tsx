import { useEffect, useState, type FormEvent } from 'react';
import { LockKeyhole } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';

type SignupRole = 'PATIENT' | 'REFERRING_DOCTOR' | 'RECEIVING_DOCTOR';
type Facility = { id: string; name: string; city: string };

export function AccountLogin({
  mode,
  onSignedIn,
  onNavigate,
}: {
  mode: 'login' | 'signup';
  onSignedIn: () => void;
  onNavigate: (path: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [role, setRole] = useState<SignupRole>('PATIENT');
  const [facilities, setFacilities] = useState<Facility[] | null>(null);
  const [facilityError, setFacilityError] = useState('');
  const [facilityAttempt, setFacilityAttempt] = useState(0);
  const signup = mode === 'signup';
  const doctor = signup && role !== 'PATIENT';

  useEffect(() => {
    if (!doctor) return;
    const controller = new AbortController();
    apiRequest<{ facilities: Facility[] }>('/api/v1/public/facilities', { signal: controller.signal })
      .then(({ facilities }) => setFacilities(facilities))
      .catch(() => {
        if (!controller.signal.aborted) setFacilityError('Could not load facilities.');
      });
    return () => controller.abort();
  }, [doctor, facilityAttempt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = new FormData(event.currentTarget);
    const field = (name: string) => String(form.get(name) ?? '');
    const credentials = { email: field('email').trim(), password: field('password') };
    setBusy(true);
    setError('');
    try {
      if (signup) {
        const data = {
          ...credentials,
          fullName: field('fullName').trim(),
          role,
          ...(doctor ? {
            registrationNumber: field('registrationNumber').trim(),
            specialty: field('specialty').trim(),
            city: field('city').trim(),
            facilityId: field('facilityId'),
          } : {
            age: Number(field('age')),
            sex: field('sex'),
            city: field('city').trim(),
            phone: field('phone').trim(),
          }),
        };
        const result = await apiRequest<{ pending: boolean }>('/api/v1/signup', {
          method: 'POST',
          body: JSON.stringify(data),
        });
        if (result.pending) {
          setPending(true);
          return;
        }
      } else {
        await apiRequest('/api/v1/session', {
          method: 'POST',
          body: JSON.stringify(credentials),
        });
      }
      onSignedIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not continue. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const labelClass = 'block text-sm font-medium text-[#111816]';
  const inputClass = 'nhfr-field mt-1.5 min-h-11 px-3.5 text-base sm:text-sm';

  return (
    <main className="mx-auto max-w-[480px] px-5 py-10 sm:py-16">
      <section className="rounded-3xl border border-[#D3DDD9] bg-white p-6 shadow-sm sm:p-9" aria-labelledby="account-heading">
        <LockKeyhole className="mb-5 h-6 w-6 text-[#0D5C54]" aria-hidden="true" />
        <h1 id="account-heading" className="font-display text-2xl font-semibold text-[#111816]">
          {pending ? 'Account awaiting approval' : signup ? 'Create your NHRF account' : 'Sign in to NHRF'}
        </h1>
        {pending ? (
          <>
            <p className="mt-3 text-sm leading-relaxed text-[#43524E]" role="status">
              Your registration was submitted. You can sign in after an administrator approves your account.
            </p>
            <button type="button" className="ts-button mt-6" onClick={() => onNavigate('/auth/login')}>
              Back to sign in
            </button>
          </>
        ) : (
          <>
            <form className="mt-6 space-y-4" onSubmit={submit}>
              {signup && (
                <label className={labelClass}>
                  Full name
                  <input className={inputClass} name="fullName" autoComplete="name" required minLength={2} maxLength={120} />
                </label>
              )}
              <label className={labelClass}>
                Email
                <input className={inputClass} type="email" name="email" autoComplete="username" required maxLength={160} />
              </label>
              <label className={labelClass}>
                Password
                <input
                  className={inputClass}
                  type="password"
                  name="password"
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  required
                  minLength={12}
                  maxLength={128}
                  aria-describedby={signup ? 'password-hint' : undefined}
                />
              </label>
              {signup && (
                <>
                  <p id="password-hint" className="-mt-2 text-xs text-[#43524E]">Use at least 12 characters.</p>
                  <label className={labelClass}>
                    Account type
                    <select className={inputClass} value={role} onChange={event => setRole(event.target.value as SignupRole)}>
                      <option value="PATIENT">Patient</option>
                      <option value="REFERRING_DOCTOR">Referring doctor</option>
                      <option value="RECEIVING_DOCTOR">Receiving doctor</option>
                    </select>
                  </label>
                </>
              )}
              {doctor && (
                <fieldset className="space-y-4 rounded-2xl border border-[#D3DDD9] px-4 pb-4">
                  <legend className="px-1 text-sm font-medium text-[#0D5C54]">Clinician details</legend>
                  <p className="text-xs text-[#43524E]">An administrator reviews clinician registrations before granting access.</p>
                  <label className={labelClass}>
                    Medical registration number
                    <input className={inputClass} name="registrationNumber" required minLength={3} maxLength={60} />
                  </label>
                  <label className={labelClass}>
                    Specialty
                    <input className={inputClass} name="specialty" required minLength={2} maxLength={80} />
                  </label>
                  <label className={labelClass}>
                    City
                    <input className={inputClass} name="city" autoComplete="address-level2" required minLength={2} maxLength={80} />
                  </label>
                  <label className={labelClass}>
                    Facility
                    <select className={inputClass} name="facilityId" defaultValue="" disabled={!facilities?.length} required>
                      <option value="" disabled>
                        {facilityError ? 'Facilities unavailable' : facilities ? 'Choose your facility' : 'Loading facilities…'}
                      </option>
                      {facilities?.map((facility) => (
                        <option key={facility.id} value={facility.id}>{facility.name} · {facility.city}</option>
                      ))}
                    </select>
                  </label>
                  {facilityError && (
                    <p className="text-sm text-red-800" role="alert">
                      {facilityError}{' '}
                      <button
                        className="font-medium underline"
                        type="button"
                        onClick={() => {
                          setFacilityError('');
                          setFacilityAttempt(value => value + 1);
                        }}
                      >
                        Retry
                      </button>
                    </p>
                  )}
                  {facilities?.length === 0 && <p className="text-xs text-[#43524E]">No facilities are available for registration.</p>}
                </fieldset>
              )}
              {signup && !doctor && (
                <fieldset className="space-y-4 rounded-2xl border border-[#D3DDD9] px-4 pb-4">
                  <legend className="px-1 text-sm font-medium text-[#0D5C54]">Patient details</legend>
                  <div className="grid grid-cols-2 gap-3">
                    <label className={labelClass}>
                      Age
                      <input className={inputClass} name="age" type="number" min={0} max={130} required />
                    </label>
                    <label className={labelClass}>
                      Sex
                      <select className={inputClass} name="sex" required defaultValue="">
                        <option value="" disabled>Select</option>
                        <option value="FEMALE">Female</option>
                        <option value="MALE">Male</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </label>
                  </div>
                  <label className={labelClass}>
                    City
                    <input className={inputClass} name="city" autoComplete="address-level2" required minLength={2} maxLength={80} />
                  </label>
                  <label className={labelClass}>
                    Phone number
                    <input className={inputClass} name="phone" type="tel" autoComplete="tel" required minLength={7} maxLength={20} />
                  </label>
                </fieldset>
              )}
              {signup && <p className="text-xs leading-relaxed text-[#43524E]">For the demo, use fictional patient and contact details.</p>}
              {error && <p role="alert" className="rounded-xl bg-[#FCEBEC] p-3 text-sm text-[#A62626]">{error}</p>}
              <button className="ts-button w-full justify-center disabled:opacity-60" disabled={busy || (doctor && !facilities?.length)}>
                {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
              </button>
            </form>
            <p className="mt-5 text-center text-sm text-[#43524E]">
              {signup ? 'Already have an account?' : 'New to NHRF?'}{' '}
              <button
                type="button"
                disabled={busy}
                className="font-semibold text-[#0D5C54] underline-offset-4 hover:underline"
                onClick={() => onNavigate(signup ? '/auth/login' : '/auth/signup')}
              >
                {signup ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          </>
        )}
      </section>
    </main>
  );
}
