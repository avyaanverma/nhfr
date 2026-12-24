import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { apiRequest } from './lib/api.ts';
import { AppShell, getNavForRole } from './components/layout/AppShell.tsx';
import { AccountLogin } from './pages/AccountLogin.tsx';
import { LandingPage, PublicDirectoryPage, PublicHeader } from './pages/PublicPages.tsx';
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
import type { ActiveActor, NotificationItem, UserRole } from './types/nhfr.ts';

function getPageTitle(path: string): string {
  if (path === '/doctor/dashboard') return 'Referring Doctor Overview';
  if (path === '/doctor/referrals/new') return 'New Broadcast Referral';
  if (path.startsWith('/doctor/referrals/')) return 'Live Broadcast Tracking Room';
  if (path === '/provider/pool') return 'Live Incoming Referral Pool';
  if (path === '/provider/assigned') return 'Assigned Cases';
  if (path.startsWith('/provider/cases/')) return 'Unlocked Clinical Workspace';
  if (path === '/patient/dashboard') return 'My Referrals';
  if (path.startsWith('/patient/referrals/') && path.endsWith('/choose')) return 'Choose Your Specialist';
  if (path.startsWith('/patient/referrals/')) return 'Live Referral Tracker';
  if (path === '/admin/verification') return 'Provider Verification Queue';
  if (path === '/admin/rules') return 'Broadcast & Timeout Rules';
  if (path === '/admin/analytics') return 'Network Analytics & Audit';
  if (path === '/directory') return 'Verified Specialist Directory';
  return 'NHRF Platform';
}

function canOpenWorkspace(path: string, role: UserRole) {
  if (path === '/directory') return true;

  switch (role) {
    case 'REFERRING_DOCTOR':
      return path === '/doctor/dashboard' || /^\/doctor\/referrals\/[^/]+$/.test(path);
    case 'RECEIVING_DOCTOR':
      return path === '/provider/pool' || path === '/provider/assigned' || /^\/provider\/cases\/[^/]+$/.test(path);
    case 'PATIENT':
      return path === '/patient/dashboard' || /^\/patient\/referrals\/[^/]+(?:\/choose)?$/.test(path);
    case 'PLATFORM_ADMIN':
      return ['/admin/verification', '/admin/rules', '/admin/analytics'].includes(path);
    case 'VERIFICATION_REVIEWER':
      return path === '/admin/verification';
    default:
      return false;
  }
}

export default function App() {
  const [path, setPath] = useState<string>(() => window.location.pathname || '/');
  const [locked, setLocked] = useState(false);
  const [actor, setActor] = useState<ActiveActor | null>(null);
  const [actorError, setActorError] = useState<string | null>(null);
  const [sessionAttempt, setSessionAttempt] = useState(0);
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

  const navigate = useCallback((nextPath: string, replace = false) => {
    if (nextPath !== window.location.pathname) {
      if (replace) window.history.replaceState({}, '', nextPath);
      else window.history.pushState({}, '', nextPath);
    }
    setPath(nextPath);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const isPublicPath = path === '/' || path === '/directory';
  useEffect(() => {
    if (isPublicPath || locked || actor) return;
    const controller = new AbortController();
    setActorError(null);
    apiRequest<{ actor: ActiveActor }>('/api/v1/me', { signal: controller.signal })
      .then(({ actor }) => {
        if (!controller.signal.aborted) setActor(actor);
      })
      .catch((err) => {
        if (controller.signal.aborted || err.status === 401) return;
        setActorError(err instanceof Error ? err.message : 'Could not check your session. Please retry.');
      });
    return () => controller.abort();
  }, [isPublicPath, locked, actor, sessionAttempt]);

  useEffect(() => {
    if (!actor) return;
    const controller = new AbortController();
    apiRequest<{ notifications: NotificationItem[] }>('/api/v1/notifications', { signal: controller.signal })
      .then(({ notifications }) => {
        if (!controller.signal.aborted) setNotifications(notifications);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [actor, path]);

  const workspacePath = actor && !canOpenWorkspace(path, actor.role)
    ? getNavForRole(actor.role)[0].path
    : path;

  useEffect(() => {
    if (actor && !isPublicPath && workspacePath !== path) {
      navigate(workspacePath, true);
    }
  }, [actor, isPublicPath, workspacePath, path, navigate]);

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
    window.location.replace('/');
  };

  if (path === '/' || (path === '/directory' && !actor) || (!isPublicPath && locked)) {
    const mode = path === '/auth/signup' ? 'signup' : 'login';
    return (
      <div className="min-h-screen bg-[#F5F7F6]">
        <PublicHeader currentPath={path} onNavigate={navigate} signedIn={!!actor} />
        {path === '/' ? <LandingPage onNavigate={navigate} /> : path === '/directory'
          ? <PublicDirectoryPage />
          : (
            <AccountLogin
              key={mode}
              mode={mode}
              onNavigate={navigate}
              onSignedIn={() => {
                setActorError(null);
                setLocked(false);
              }}
            />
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
                onClick={() => setSessionAttempt(value => value + 1)}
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
    if (workspacePath === '/directory') return <PublicDirectoryPage />;

    // Level 1: Referring Doctor
    if (workspacePath === '/doctor/dashboard') return <DoctorDashboardPage onNavigate={navigate} />;
    if (workspacePath === '/doctor/referrals/new') {
      return <NewReferralPage onNavigate={navigate} onToast={showToast} />;
    }
    if (workspacePath.startsWith('/doctor/referrals/')) {
      const id = workspacePath.replace('/doctor/referrals/', '');
      return <LiveBroadcastRoomPage referralId={id} onNavigate={navigate} onToast={showToast} />;
    }

    // Level 2: Receiving Doctor / Hospital
    if (workspacePath === '/provider/pool') {
      return <ProviderPoolPage onNavigate={navigate} onToast={showToast} />;
    }
    if (workspacePath === '/provider/assigned') {
      return <ProviderAssignedPage onNavigate={navigate} />;
    }
    if (workspacePath.startsWith('/provider/cases/')) {
      const id = workspacePath.replace('/provider/cases/', '');
      return <ProviderCaseDetailPage referralId={id} onNavigate={navigate} onToast={showToast} />;
    }

    // Level 3: Patient Portal
    if (workspacePath === '/patient/dashboard') {
      return <PatientDashboardPage onNavigate={navigate} />;
    }
    if (/^\/patient\/referrals\/[^/]+\/choose$/.test(workspacePath)) {
      const id = workspacePath.replace('/patient/referrals/', '').replace('/choose', '');
      return (
        <PatientChooseDoctorPage referralId={id} onNavigate={navigate} onToast={showToast} />
      );
    }
    if (workspacePath.startsWith('/patient/referrals/')) {
      const id = workspacePath.replace('/patient/referrals/', '');
      return <PatientTrackerPage referralId={id} onNavigate={navigate} />;
    }

    // Level 4: Admin Portal
    if (workspacePath === '/admin/verification') {
      return <AdminVerificationPage onToast={showToast} />;
    }
    if (workspacePath === '/admin/rules') {
      return <AdminRulesPage onToast={showToast} />;
    }
    if (workspacePath === '/admin/analytics') {
      return <AdminAnalyticsPage onToast={showToast} />;
    }

    return null;
  };

  return (
    <>
      <AppShell
        actor={actor}
        currentPath={workspacePath}
        pageTitle={getPageTitle(workspacePath)}
        notifications={notifications}
        onNavigate={navigate}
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
