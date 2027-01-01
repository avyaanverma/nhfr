import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { apiRequest, setDemoPersona } from './lib/api.ts';
import { AppShell, getNavForRole, PERSONA_OPTIONS } from './components/layout/AppShell.tsx';
import { LanguageSwitcher } from './components/layout/LanguageSwitcher.tsx';
import { useLanguage } from './lib/i18n.tsx';
import {
  DemoRolesPage,
  LandingPage,
  PublicDirectoryPage,
  PublicHeader,
  PublicInfoPage,
  PublicWorkflowPage,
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
  AdminReferralsPage,
  AdminRulesPage,
  AdminVerificationPage,
} from './pages/AdminPages.tsx';
import type { ActiveActor, DemoPersonaKey, NotificationItem, UserRole } from './types/nhfr.ts';

export function getPageTitle(path: string, t: (key: string) => string): string {
  if (path === '/doctor/dashboard') return t('pageTitle.doctorDashboard');
  if (path === '/doctor/referrals/new' || path === '/provider/referrals/new') return t('pageTitle.doctorNew');
  if (path.startsWith('/doctor/referrals/') || path.startsWith('/provider/referrals/')) return t('pageTitle.doctorBroadcast');
  if (path === '/provider/sent') return t('pageTitle.providerSent');
  if (path === '/provider/pool') return t('pageTitle.providerPool');
  if (path === '/provider/assigned') return t('pageTitle.providerAssigned');
  if (path.startsWith('/provider/cases/')) return t('pageTitle.providerCase');
  if (path === '/patient/dashboard') return t('pageTitle.patientDashboard');
  if (path.startsWith('/patient/referrals/') && path.endsWith('/choose')) return t('pageTitle.patientChoose');
  if (path.startsWith('/patient/referrals/')) return t('pageTitle.patientTracker');
  if (path === '/admin/verification') return t('pageTitle.adminVerification');
  if (path === '/admin/referrals') return t('pageTitle.adminAssignments');
  if (path === '/admin/rules') return t('pageTitle.adminRules');
  if (path === '/admin/analytics') return t('pageTitle.adminAnalytics');
  if (path === '/directory') return t('pageTitle.directory');
  return t('pageTitle.default');
}

export function canOpenWorkspace(path: string, role: UserRole) {
  if (path === '/directory') return true;

  switch (role) {
    case 'REFERRING_DOCTOR':
      return path === '/doctor/dashboard' || /^\/doctor\/referrals\/[^/]+$/.test(path);
    case 'RECEIVING_DOCTOR':
      return path === '/provider/pool' || path === '/provider/assigned' || path === '/provider/sent' || /^\/provider\/(cases|referrals)\/[^/]+$/.test(path);
    case 'PATIENT':
      return path === '/patient/dashboard' || /^\/patient\/referrals\/[^/]+(?:\/choose)?$/.test(path);
    case 'PLATFORM_ADMIN':
      return ['/admin/verification', '/admin/referrals', '/admin/rules', '/admin/analytics'].includes(path);
    case 'VERIFICATION_REVIEWER':
      return path === '/admin/verification';
    default:
      return false;
  }
}

export function demoRoleForPath(path: string, selected: DemoPersonaKey | null): DemoPersonaKey | null {
  if (path.startsWith('/doctor/')) return 'dr_sharma';
  if (path.startsWith('/provider/')) return selected === 'dr_nair' ? selected : 'dr_patel';
  if (path.startsWith('/patient/')) return 'patient_aarav';
  if (path.startsWith('/admin/')) return 'nhfr_admin';
  if (path === '/directory') return selected;
  return null;
}

function getStoredRole(): DemoPersonaKey | null {
  const selected = window.sessionStorage.getItem('nhfr-demo-role');
  return PERSONA_OPTIONS.find((option) => option.key === selected)?.key ?? null;
}

export default function App() {
  const { t } = useLanguage();
  const [path, setPath] = useState<string>(() => window.location.pathname || '/');
  const [referralPatientId, setReferralPatientId] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState(getStoredRole);
  const [loadedRole, setLoadedRole] = useState<{ persona: DemoPersonaKey; actor: ActiveActor } | null>(null);
  const [actorError, setActorError] = useState<string | null>(null);
  const [workspaceAttempt, setWorkspaceAttempt] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const persona = demoRoleForPath(path, selectedRole);
  const actor = loadedRole && loadedRole.persona === persona ? loadedRole.actor : null;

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
    setReferralPatientId(null);
    setPath(nextPath);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onPop = () => {
      setReferralPatientId(null);
      setPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    setDemoPersona(persona);
    setActorError(null);
    setNotifications([]);
    setLoadedRole(null);
    if (!persona) return;
    const controller = new AbortController();
    apiRequest<{ actor: ActiveActor }>('/api/v1/me', { signal: controller.signal })
      .then(({ actor }) => {
        if (!controller.signal.aborted) setLoadedRole({ persona, actor });
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setActorError(err instanceof Error ? err.message : 'Could not open this demo role. Please retry.');
        }
      });
    return () => controller.abort();
  }, [persona, workspaceAttempt]);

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
    if (actor && workspacePath !== path) {
      navigate(workspacePath, true);
    }
  }, [actor, workspacePath, path, navigate]);

  const handleMarkAllRead = () => {
    apiRequest('/api/v1/notifications/read', { method: 'POST' })
      .then(() => setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true }))))
      .catch(() => {});
  };

  const handleSelectPersona = (next: DemoPersonaKey) => {
    const option = PERSONA_OPTIONS.find((item) => item.key === next);
    if (!option) return;
    window.sessionStorage.setItem('nhfr-demo-role', next);
    setSelectedRole(next);
    navigate(option.defaultPath);
  };

  const handleExitToLanding = () => {
    window.sessionStorage.removeItem('nhfr-demo-role');
    setSelectedRole(null);
    navigate('/');
  };

  if (!persona) {
    let content = <DemoRolesPage onSelectPersona={handleSelectPersona} />;
    if (path === '/') content = <LandingPage onNavigate={navigate} onSelectPersona={handleSelectPersona} />;
    else if (path === '/directory') content = <PublicDirectoryPage />;
    else if (path === '/info') content = <PublicInfoPage onNavigate={navigate} onSelectPersona={handleSelectPersona} />;
    else if (path === '/workflow') content = <PublicWorkflowPage onNavigate={navigate} onSelectPersona={handleSelectPersona} />;
    return (
      <div className="min-h-screen bg-[#FAF7FC]">
        <PublicHeader currentPath={path} onNavigate={navigate} onSelectPersona={handleSelectPersona} />
        {content}
      </div>
    );
  }

  // Fallback load / error state for workspace routes before actor resolves
  if (!actor) {
    if (actorError) {
      return (
        <div className="min-h-screen bg-[#FAF7FC] flex items-center justify-center px-6 relative">
          <div className="fixed top-4 right-4 z-50">
            <LanguageSwitcher />
          </div>
          <div className="max-w-md w-full bg-white border border-[#E2D5EA] rounded-2xl p-8 space-y-4 text-center">
            <h1 className="font-display font-semibold text-lg text-[#3A1C4A]">
              {t('common.connectionError')}
            </h1>
            <p className="text-[13.5px] text-[#62317B] leading-relaxed">
              {actorError}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setWorkspaceAttempt(value => value + 1)}
                className="ts-button !min-block-size-[2.4rem] !text-[13px]"
              >
                <span>{t('common.retry')}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="ts-button-ghost !min-block-size-[2.4rem] !text-[13px]"
              >
                {t('common.backLanding')}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#FAF7FC] flex items-center justify-center text-sm text-[#7C5A8E] relative">
        <div className="fixed top-4 right-4 z-50">
          <LanguageSwitcher />
        </div>
        {t('common.connecting')}
      </div>
    );
  }

  const renderWorkspaceContent = () => {
    if (workspacePath === '/directory') return <PublicDirectoryPage />;

    const doctorWorkspace = workspacePath.startsWith('/provider/') ? '/provider' : '/doctor';
    if (workspacePath === '/doctor/dashboard' || workspacePath === '/provider/sent') {
      return <DoctorDashboardPage workspace={doctorWorkspace} onNavigate={navigate} />;
    }
    if (workspacePath === `${doctorWorkspace}/referrals/new`) {
      return (
        <NewReferralPage
          workspace={doctorWorkspace}
          doctorId={actor.doctorProfileId}
          initialPatientId={referralPatientId}
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }
    if (workspacePath.startsWith(`${doctorWorkspace}/referrals/`)) {
      const id = workspacePath.slice(`${doctorWorkspace}/referrals/`.length);
      return <LiveBroadcastRoomPage key={id} referralId={id} workspace={doctorWorkspace} onNavigate={navigate} onToast={showToast} />;
    }

    if (workspacePath === '/provider/pool') {
      return <ProviderPoolPage onNavigate={navigate} onToast={showToast} />;
    }
    if (workspacePath === '/provider/assigned') {
      return <ProviderAssignedPage onNavigate={navigate} />;
    }
    if (workspacePath.startsWith('/provider/cases/')) {
      const id = workspacePath.replace('/provider/cases/', '');
      return (
        <ProviderCaseDetailPage
          referralId={id}
          onNavigate={navigate}
          onToast={showToast}
          onReferPatient={(patientId) => {
            navigate('/provider/referrals/new');
            setReferralPatientId(patientId);
          }}
        />
      );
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
    if (workspacePath === '/admin/referrals') {
      return <AdminReferralsPage onToast={showToast} />;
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
        key={persona}
        activePersona={persona}
        onSwitchPersona={handleSelectPersona}
        actor={actor}
        currentPath={workspacePath}
        pageTitle={getPageTitle(workspacePath, t)}
        notifications={notifications}
        onNavigate={navigate}
        onMarkAllRead={handleMarkAllRead}
        onExit={handleExitToLanding}
      >
        {renderWorkspaceContent()}
      </AppShell>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#3A1C4A] text-white px-5 py-3 rounded-full text-[13px] font-medium flex items-center gap-2.5 max-w-md shadow-lg">
          <CheckCircle2 className="w-4 h-4 text-[#64B5AC] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </>
  );
}
