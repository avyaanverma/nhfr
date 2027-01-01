import { useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Compass,
  HeartPulse,
  Inbox,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import type { ActiveActor, DemoPersonaKey, NotificationItem, UserRole } from '../../types/nhfr.ts';
import { useLanguage } from '../../lib/i18n.tsx';
import { LanguageSwitcher } from './LanguageSwitcher.tsx';
import { EmergencyTicker } from './EmergencyTicker.tsx';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: typeof Activity;
}

export const PERSONA_OPTIONS: { key: DemoPersonaKey; label: string; sub: string; defaultPath: string }[] = [
  { key: 'dr_sharma', label: 'Dr. Sharma (Referring)', sub: 'General Medicine · Bengaluru', defaultPath: '/doctor/dashboard' },
  { key: 'dr_patel', label: 'Dr. Patel (Receiving #1)', sub: 'Cardiology · Manipal', defaultPath: '/provider/pool' },
  { key: 'dr_nair', label: 'Dr. Nair (Receiving #2)', sub: 'Cardiology · Narayana', defaultPath: '/provider/pool' },
  { key: 'patient_aarav', label: 'Patient (Aarav)', sub: 'Patient Portal · Bengaluru', defaultPath: '/patient/dashboard' },
  { key: 'nhfr_admin', label: 'NHRS Admin', sub: 'Governance & Audit', defaultPath: '/admin/verification' },
];

export function getNavForRole(role: UserRole): NavItem[] {
  if (role === 'REFERRING_DOCTOR') {
    return [
      { id: 'doc-dash', label: 'Overview', path: '/doctor/dashboard', icon: Activity },
      { id: 'doc-new', label: 'Refer patient', path: '/doctor/referrals/new', icon: PlusCircle },
      { id: 'pub-dir', label: 'Directory', path: '/directory', icon: Building2 },
    ];
  }
  if (role === 'RECEIVING_DOCTOR') {
    return [
      { id: 'prov-pool', label: 'Incoming pool', path: '/provider/pool', icon: Inbox },
      { id: 'prov-assigned', label: 'Assigned cases', path: '/provider/assigned', icon: ClipboardList },
      { id: 'prov-sent', label: 'Sent referrals', path: '/provider/sent', icon: Activity },
      { id: 'prov-new', label: 'Refer patient', path: '/provider/referrals/new', icon: PlusCircle },
      { id: 'pub-dir', label: 'Directory', path: '/directory', icon: Building2 },
    ];
  }
  if (role === 'PATIENT') {
    return [
      { id: 'pat-dash', label: 'My referrals', path: '/patient/dashboard', icon: HeartPulse },
      { id: 'pub-dir', label: 'Find specialists', path: '/directory', icon: Compass },
    ];
  }
  const directory = { id: 'pub-dir', label: 'Directory', path: '/directory', icon: Building2 };
  const verification = { id: 'adm-ver', label: 'Verification', path: '/admin/verification', icon: ShieldCheck };
  if (role === 'PLATFORM_ADMIN') {
    return [
      verification,
      { id: 'adm-ref', label: 'Assignments', path: '/admin/referrals', icon: UserCheck },
      { id: 'adm-rules', label: 'Broadcast rules', path: '/admin/rules', icon: Settings },
      { id: 'adm-ana', label: 'Analytics & audit', path: '/admin/analytics', icon: BarChart3 },
      directory,
    ];
  }
  if (role === 'VERIFICATION_REVIEWER') return [verification, directory];
  return [directory];
}

export function AppShell({
  actor,
  currentPath,
  pageTitle,
  notifications,
  activePersona,
  onNavigate,
  onSwitchPersona,
  onMarkAllRead,
  onExit,
  children,
}: {
  actor: ActiveActor;
  currentPath: string;
  pageTitle: string;
  notifications: NotificationItem[];
  activePersona: DemoPersonaKey | null;
  onNavigate: (path: string) => void;
  onSwitchPersona: (persona: DemoPersonaKey) => void;
  onMarkAllRead: () => void;
  onExit: () => void;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const { t } = useLanguage();

  const navItems = getNavForRole(actor.role);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="min-h-screen flex bg-[#FAF7FC] text-[#3A1C4A]">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#3A1C4A]/35 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Architectural Left Rail */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen bg-[#F6F1FA] border-r border-[#E2D5EA] flex flex-col transition-all duration-200 ${
          collapsed ? 'w-[74px]' : 'w-[248px]'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="h-[68px] px-5 flex items-center justify-between border-b border-[#E2D5EA]/80">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="text-left min-w-0 focus-visible:outline-2 focus-visible:outline-[#62317B] rounded"
          >
            {collapsed ? (
              <span className="font-display font-bold text-lg tracking-tight text-[#62317B]">
                N
              </span>
            ) : (
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-display font-bold text-[1.2rem] tracking-[-0.025em] text-[#3A1C4A]">
                    NHRS
                  </span>
                  <span className="text-[11px] text-[#7C5A8E] truncate">
                    {t('brand.byPixiClinic')}
                  </span>
                </div>
                <p className="text-[10.5px] text-[#7C5A8E] truncate">
                  {t('brand.fullName')}
                </p>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-full text-[#62317B] hover:text-[#3A1C4A] hover:bg-[#EAE0F0] transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-full text-[#62317B] hover:bg-[#EAE0F0]"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentPath === item.path || currentPath.startsWith(item.path + '/');
            const labelMap: Record<string, string> = {
              'doc-dash': t('nav.overview'),
              'doc-new': t('nav.newReferral'),
              'prov-new': t('nav.newReferral'),
              'prov-sent': t('nav.sentReferrals'),
              'pub-dir': t(actor.role === 'PATIENT' ? 'nav.findSpecialists' : 'nav.directory'),
              'prov-pool': t('nav.incomingPool'),
              'prov-assigned': t('nav.assignedCases'),
              'pat-dash': t('nav.myReferrals'),
              'adm-ver': t('nav.verification'),
              'adm-ref': t('nav.assignments'),
              'adm-rules': t('nav.broadcastRules'),
              'adm-ana': t('nav.analyticsAudit'),
            };
            const translatedLabel = labelMap[item.id] ?? item.label;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.path);
                  setMobileOpen(false);
                }}
                title={collapsed ? translatedLabel : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-[14px] transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#62317B] text-white font-medium'
                    : 'text-[#62317B] hover:bg-[#EAE0F0]/75 hover:text-[#3A1C4A]'
                }`}
              >
                <Icon className="w-[17px] h-[17px] shrink-0" />
                {!collapsed && <span className="truncate">{translatedLabel}</span>}
              </button>
            );
          })}
        </nav>

        <div className="px-4 py-4 border-t border-[#E2D5EA]/80 space-y-3">
          {!collapsed && (
            <div className="px-1">
              <p className="text-[13px] font-semibold text-[#3A1C4A] truncate">{actor.fullName}</p>
              <p className="text-[12px] text-[#7C5A8E] truncate">
                {t(`role.${actor.role}`)}
              </p>
            </div>
          )}
          <button
            type="button"
            aria-label={t('shell.exitWorkspace')}
            onClick={onExit}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-[13px] text-[#62317B] hover:bg-[#EAE0F0] hover:text-[#3A1C4A] transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>{t('shell.exitWorkspace')}</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-[68px] bg-[#FAF7FC]/92 backdrop-blur-sm border-b border-[#E2D5EA] px-4 lg:px-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-full text-[#62317B] hover:bg-[#EAE0F0]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display font-semibold text-[16px] lg:text-[18px] tracking-[-0.015em] text-[#3A1C4A] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <label htmlFor="demo-role-switcher" className="hidden xl:inline text-[12px] text-[#7C5A8E] whitespace-nowrap">
                {t('shell.demoRole')}
              </label>
              <select
                id="demo-role-switcher"
                value={activePersona ?? ''}
                onChange={(e) => {
                  const next = e.target.value as DemoPersonaKey;
                  if (next) onSwitchPersona(next);
                }}
                className="h-9 px-3.5 rounded-full border border-[#D7C7E1] bg-white text-[12.5px] font-medium text-[#3A1C4A] focus:outline-none focus:ring-2 focus:ring-[#62317B]/25 focus:border-[#62317B] max-w-[105px] sm:max-w-[205px]"
              >
                {PERSONA_OPTIONS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {t(`persona.${p.key}`)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative h-9 w-9 inline-flex items-center justify-center rounded-full border border-[#D7C7E1] bg-white text-[#62317B] hover:text-[#3A1C4A] hover:bg-[#F3ECF7] transition-colors"
              aria-label="Open notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#62317B] text-white text-[10px] font-mono tabular-nums font-semibold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <LanguageSwitcher />
          </div>
        </header>

        <EmergencyTicker topClass="top-[68px]" zClass="z-10" />

        <main className="flex-1 px-4 py-8 lg:px-10 lg:py-10 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Notification Slide-Over Drawer */}
      {notifOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#3A1C4A]/30 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNotifOpen(false);
          }}
        >
          <div className="w-full max-w-md bg-white h-full border-l border-[#E2D5EA] flex flex-col">
            <div className="px-6 py-5 border-b border-[#E2D5EA] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4 text-[#62317B]" />
                <h2 className="font-display font-semibold text-base text-[#3A1C4A]">
                  {t('notif.title')}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-xs font-medium text-[#62317B] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {t('notif.markAllRead')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="p-1.5 rounded-full text-[#62317B] hover:bg-[#F3ECF7]"
                  aria-label="Close notifications"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#E4ECE8]">
              {notifications.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#7C5A8E]">
                  {t('notif.empty')}
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`px-6 py-4 transition-colors ${
                      n.isRead ? 'bg-white' : 'bg-[#F2E7F9]/55'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[14px] font-medium text-[#3A1C4A]">{n.title}</p>
                      <span className="text-[11px] font-mono tabular-nums text-[#7C5A8E] shrink-0">
                        {new Date(n.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#62317B] mt-1 leading-relaxed">{n.body}</p>
                    {n.referralId && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          if (actor.role === 'REFERRING_DOCTOR') {
                            onNavigate(`/doctor/referrals/${n.referralId}`);
                          } else if (actor.role === 'PATIENT') {
                            onNavigate(`/patient/referrals/${n.referralId}`);
                          } else if (actor.role === 'RECEIVING_DOCTOR') {
                            if (n.sentByMe) onNavigate(`/provider/referrals/${n.referralId}`);
                            else if (n.assignedToMe) onNavigate(`/provider/cases/${n.referralId}`);
                            else onNavigate('/provider/pool');
                          } else if (actor.role === 'PLATFORM_ADMIN') {
                            onNavigate('/admin/referrals');
                          }
                        }}
                        className="mt-2.5 text-xs font-medium text-[#62317B] hover:underline inline-flex items-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Open referral
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
