import { useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';

export function DemoLogin({ onSignedIn }: { onSignedIn: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <main className="min-h-[80vh] grid place-items-center bg-[#F5F7F6] px-5">
      <form className="w-full max-w-sm rounded-3xl bg-white p-8 border border-[#D3DDD9] shadow-sm"
        onSubmit={async event => {
          event.preventDefault();
          if (busy) return;
          const code = String(new FormData(event.currentTarget).get('code')).trim();
          setBusy(true);
          setError('');
          try {
            await apiRequest('/api/v1/session', { method: 'POST', body: JSON.stringify({ code }) });
            onSignedIn();
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not sign in. Please retry.');
          } finally {
            setBusy(false);
          }
        }}>
        <LockKeyhole className="text-[#0D5C54] mb-5" aria-hidden />
        <h1 className="font-display text-2xl font-semibold">Sign in to NHRF</h1>
        <p className="text-sm text-[#43524E] mt-2 mb-6">Use your shared demo code to access all roles. Use fictional patient data only.</p>
        <label className="text-sm font-medium" htmlFor="code">Demo access code</label>
        <input id="code" name="code" type="password" autoComplete="current-password" required
          className="block w-full border border-[#A9BBB5] rounded-xl p-3 mt-2 focus:outline-[#0D5C54]" />
        {error && <p role="alert" className="text-sm text-red-800 mt-3">{error}</p>}
        <button className="ts-button w-full justify-center mt-5" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <a href="/" className="block text-center text-sm text-[#0D5C54] mt-5">Back to home</a>
      </form>
    </main>
  );
}
