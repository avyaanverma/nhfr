import { DemoLogin } from './pages/DemoLogin.tsx';
import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { CheckCircle2 } from 'lucide-react';
import { auth } from './lib/firebase.ts';
import {
  apiRequest,
  getActiveDemoPersona,
  setActiveDemoPersona,
} from './lib/api.ts';
import { AppShell, PERSONA_OPTIONS } from './components/layout/AppShell.tsx';
import {
  AuthPage,
  LandingPage,
  PublicDirectoryPage,
  PublicHeader,
} from './pages/PublicPages.tsx';
import {
  DoctorDashboardPage,
  LiveBroadcastRoomPage,
  NewReferralPage,
} from './pages/DoctorPages.tsx';
import {
  ProviderAssignedPage,
  ProviderCaseDetailPage,
  ProviderPoolPage,
} from './pages/ProviderPages.tsx';
import {
  PatientChooseDoctorPage,
  PatientDashboardPage,
  PatientTrackerPage,
} from './pages/PatientPages.tsx';
import {
  AdminAnalyticsPage,
  AdminRulesPage,
  AdminVerificationPage,
} from './pages/AdminPages.tsx';
import type { ActiveActor, DemoPersonaKey, NotificationItem } from './types/nhfr.ts';

function getPageTitle(path: string): string {
  if (path === '/doctor/dashboard') return 'Referring Doctor Overview';
  if (path === '/doctor/referrals/new') return 'New Broadcast Referral';
  if (path.startsWith('/doctor/referrals/')) return 'Live Broadcast Tracking Room';
  if (path === '/provider/pool') return 'Live Incoming Referral Pool';
  if (path === '/provider/assigned') return 'Assigned Cases';
  if (path.startsWith('/provider/cases/')) return 'Unlocked Clinical Workspace';
  if (path === '/patient/dashboard') return 'My Referrals';
  if (path.endsWith('/choose')) return 'Choose Your Specialist';
  if (path.startsWith('/patient/referrals/')) return 'Live Referral Tracker';
  if (path === '/admin/verification') return 'Provider Verification Queue';
  if (path === '/admin/rules') return 'Broadcast & Timeout Rules';
  if (path === '/admin/analytics') return 'Network Analytics & Audit';
  if (path === '/directory') return 'Verified Specialist Directory';
  return 'NHRF Platform';
}

export default function App() {
  const [path, setPath] = useState<string>(() => window.location.pathname || '/');
  const [locked, setLocked] = useState(false);
  const [actor, setActor] = useState<ActiveActor | null>(null);
  const [actorError, setActorError] = useState<string | null>(null);
  const [activePersona, setPersonaState] = useState<DemoPersonaKey | null>(() =>
    getActiveDemoPersona(),
  );
  const [firebaseUserEmail, setFirebaseUserEmail] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const lock = () => {
      setLocked(true);
      setActor(null);
      setNotifications([]);
    };
    window.addEventListener('nhfr:session-required', lock);
    return () => window.removeEventListener('nhfr:session-required', lock);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 4500);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    window.history.pushState({}, '', nextPath);
    setPath(nextPath);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const loadActorAndNotifs = useCallback(() => {
    setActorError(null);
    apiRequest<{ actor: ActiveActor }>('/api/v1/me')
      .then((res) => {
        setActor(res.actor);
        return apiRequest<{ notifications: NotificationItem[] }>('/api/v1/notifications');
      })
      .then((nRes) => setNotifications(nRes.notifications))
      .catch((err) => {
        setActorError(
          err instanceof Error
            ? err.message
            : 'Unable to reach the NHRF API. Check server logs or retry.',
        );
      });
  }, []);

  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUserEmail(user?.email ?? null);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (path !== '/' && path !== '/directory' && !locked) {
      loadActorAndNotifs();
    }
  }, [path, activePersona, locked, loadActorAndNotifs]);

  const handleSelectPersona = (persona: DemoPersonaKey) => {
    setActiveDemoPersona(persona);
    setPersonaState(persona);
    const meta = PERSONA_OPTIONS.find((p) => p.key === persona);
    if (meta) {
      navigate(meta.defaultPath);
      showToast(`Switched workspace to ${meta.label}`);
    }
  };

  const handleMarkAllRead = () => {
    apiRequest('/api/v1/notifications/read', { method: 'POST' })
      .then(() => setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true }))))
      .catch(() => {});
  };

  const handleExitToLanding = async () => {
    try {
      await apiRequest('/api/v1/session', { method: 'DELETE' });
    } catch {
      showToast('Sign out failed. Please retry.');
      return;
    }
    setActiveDemoPersona(null);
    if (auth?.currentUser) {
      await signOut(auth).catch(() => {});
    }
    window.location.replace('/');
  };

  if (path !== '/' && path !== '/directory' && locked) {
    return <DemoLogin onSignedIn={() => {
      setActorError(null);
      setLocked(false);
    }} />;
  }

  if (path === '/' || (path === '/directory' && !actor) || (path === '/auth/login' && actor)) {
    return (
      <div className="min-h-screen bg-[#F5F7F6]">
        <PublicHeader
          currentPath={path}
          onNavigate={navigate}
          onSelectPersona={handleSelectPersona}
        />
        {path === '/' && (
          <LandingPage onNavigate={navigate} onSelectPersona={handleSelectPersona} />
        )}
        {path === '/directory' && <PublicDirectoryPage />}
        {path === '/auth/login' && (
          <AuthPage
            onSelectPersona={handleSelectPersona}
            onGoogleAuthenticated={() => {
              showToast('Signed in with Google.');
              handleSelectPersona(activePersona ?? 'patient_aarav');
            }}
          />
        )}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#111816] text-white px-5 py-3 rounded-full text-[13px] font-medium flex items-center gap-2.5 shadow-lg">
            <CheckCircle2 className="w-4 h-4 text-[#64B5AC] shrink-0" />
            <span>{toast}</span>
          </div>
        )}
      </div>
    );
  }

  // Fallback load / error state for workspace routes before actor resolves
  if (!actor) {
    if (actorError) {
      return (
        <div className="min-h-screen bg-[#F5F7F6] flex items-center justify-center px-6">
          <div className="max-w-md w-full bg-white border border-[#D3DDD9] rounded-2xl p-8 space-y-4 text-center">
            <h1 className="font-display font-semibold text-lg text-[#111816]">
              Could not connect to workspace
            </h1>
            <p className="text-[13.5px] text-[#43524E] leading-relaxed">
              {actorError}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={loadActorAndNotifs}
                className="ts-button !min-block-size-[2.4rem] !text-[13px]"
              >
                <span>Retry connection</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="ts-button-ghost !min-block-size-[2.4rem] !text-[13px]"
              >
                Back to landing
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#F5F7F6] flex items-center justify-center text-sm text-[#667570]">
        Connecting to NHRF Clinical Workspace...
      </div>
    );
  }

  const renderWorkspaceContent = () => {
    if (path === '/directory') return <PublicDirectoryPage />;

    // Level 1: Referring Doctor
    if (path === '/doctor/dashboard') return <DoctorDashboardPage onNavigate={navigate} />;
    if (path === '/doctor/referrals/new') {
      return <NewReferralPage onNavigate={navigate} onToast={showToast} />;
    }
    if (path.startsWith('/doctor/referrals/')) {
      const id = path.replace('/doctor/referrals/', '');
      return <LiveBroadcastRoomPage referralId={id} onNavigate={navigate} onToast={showToast} />;
    }

    // Level 2: Receiving Doctor / Hospital
    if (path === '/provider/pool') {
      return <ProviderPoolPage onNavigate={navigate} onToast={showToast} />;
    }
    if (path === '/provider/assigned') {
      return <ProviderAssignedPage onNavigate={navigate} />;
    }
    if (path.startsWith('/provider/cases/')) {
      const id = path.replace('/provider/cases/', '');
      return <ProviderCaseDetailPage referralId={id} onNavigate={navigate} onToast={showToast} />;
    }

    // Level 3: Patient Portal
    if (path === '/patient/dashboard') {
      return <PatientDashboardPage onNavigate={navigate} />;
    }
    if (path.startsWith('/patient/referrals/') && path.endsWith('/choose')) {
      const id = path.replace('/patient/referrals/', '').replace('/choose', '');
      return (
        <PatientChooseDoctorPage referralId={id} onNavigate={navigate} onToast={showToast} />
      );
    }
    if (path.startsWith('/patient/referrals/')) {
      const id = path.replace('/patient/referrals/', '');
      return <PatientTrackerPage referralId={id} onNavigate={navigate} />;
    }

    // Level 4: Admin Portal
    if (path === '/admin/verification') {
      return <AdminVerificationPage onToast={showToast} />;
    }
    if (path === '/admin/rules') {
      return <AdminRulesPage onToast={showToast} />;
    }
    if (path === '/admin/analytics') {
      return <AdminAnalyticsPage onToast={showToast} />;
    }

    return <DoctorDashboardPage onNavigate={navigate} />;
  };

  return (
    <>
      <AppShell
        actor={actor}
        currentPath={path}
        pageTitle={getPageTitle(path)}
        notifications={notifications}
        activePersona={activePersona}
        firebaseUserEmail={firebaseUserEmail}
        onNavigate={navigate}
        onSwitchPersona={handleSelectPersona}
        onMarkAllRead={handleMarkAllRead}
        onSignOut={handleExitToLanding}
      >
        {renderWorkspaceContent()}
      </AppShell>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#111816] text-white px-5 py-3 rounded-full text-[13px] font-medium flex items-center gap-2.5 max-w-md shadow-lg">
          <CheckCircle2 className="w-4 h-4 text-[#64B5AC] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </>
  );
}
