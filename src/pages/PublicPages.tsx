import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  MapPin,
  Menu,
  Phone,
  Search,
  ShieldCheck,
  Stethoscope,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { PERSONA_OPTIONS } from '../components/layout/AppShell.tsx';
import { LanguageSwitcher } from '../components/layout/LanguageSwitcher.tsx';
import { EmergencyTicker } from '../components/layout/EmergencyTicker.tsx';
import { useLanguage } from '../lib/i18n.tsx';
import type { DemoPersonaKey, DirectoryDoctor } from '../types/nhfr.ts';

interface PublicStats {
  verifiedDoctorsCount: number;
  verifiedFacilitiesCount: number;
  totalReferralsCoordinated: number;
  activeBroadcastsCount: number;
  emergencyHubs: { id: string; name: string; city: string; emergencyPhone: string }[];
}

const ROUTE_STOPS = [
  {
    id: 'created',
    label: 'Created',
    summary: 'Referring clinician records explicit patient consent, urgency, anonymized triage summary, and optional prescription image.',
    visibility: 'Consent recorded. Prescription stays encrypted.',
  },
  {
    id: 'broadcast',
    label: 'Wave broadcast',
    summary: 'Matching NMC-verified specialists in the chosen city and radius receive the anonymized summary at the same time.',
    visibility: 'No patient name, phone number, or ABHA ID leaves the room.',
  },
  {
    id: 'claim',
    label: 'Atomic claim',
    summary: 'The first specialist to accept wins an atomic lock. Every other offer closes automatically so two hospitals never double-book.',
    visibility: 'Full notes and 15-minute signed prescription unlock for the winner only.',
  },
  {
    id: 'attended',
    label: 'Visit attended',
    summary: 'The receiving team marks the patient as attended when they arrive at the facility, updating the referring clinician and patient.',
    visibility: 'Live status syncs across every workspace.',
  },
  {
    id: 'closed',
    label: 'Closed',
    summary: 'A short outcome summary returns to the referring clinician and the patient, completing the closed-loop referral record.',
    visibility: 'Append-only audit trail retained for governance review.',
  },
];

const ROLE_VIEWS: {
  persona: DemoPersonaKey;
  label: string;
  heading: string;
  description: string;
  sees: string[];
  action: string;
}[] = [
  {
    persona: 'dr_sharma',
    label: 'Referring doctor',
    heading: 'Send once, watch the pool respond live.',
    description:
      'Replace one-to-one phone calls with wave-based targeting across verified specialists. Track notified, viewed, declined, and info-requested counts in real time.',
    sees: [
      'Patient record, consent checkbox, and prescription upload',
      'Live countdown timer with demo timeout trigger',
      'Assigned specialist details and closed-loop outcome note',
    ],
    action: 'Open doctor console',
  },
  {
    persona: 'dr_patel',
    label: 'Receiving specialist',
    heading: 'Triage fast, claim atomically.',
    description:
      'Review clean anonymized summaries sorted by urgency. One tap claims the case via database lock, declines with a reason, or asks the referring doctor a question.',
    sees: [
      'Anonymized age, sex, city, specialty, and triage summary',
      'Online availability toggle for incoming broadcasts',
      'Unlocked patient details and lightbox prescription after accept',
    ],
    action: 'Open incoming pool',
  },
  {
    persona: 'patient_aarav',
    label: 'Patient portal',
    heading: 'Know where care stands at every step.',
    description:
      'Follow a five-step tracker from creation to closure. If no specialist accepts before the window ends, choose any verified doctor yourself without restarting.',
    sees: [
      'Five-step referral journey with live countdown',
      'Confirmed doctor, facility address, phone, and OPD fee',
      'Consent scope record and direct specialist fallback picker',
    ],
    action: 'Open patient tracker',
  },
  {
    persona: 'nhfr_admin',
    label: 'NHRF governance',
    heading: 'Verify credentials, tune rules, audit everything.',
    description:
      'Onboard and verify clinicians before they enter broadcast pools. Adjust default wave sizes and fallback deadlines without touching referral records.',
    sees: [
      'Verification queue with NMC registration and add-doctor flow',
      'Wave size, escalation interval, and timeout rules',
      'Complaints desk and append-only global audit log',
    ],
    action: 'Open admin console',
  },
];

export function PublicHeader({
  currentPath,
  onNavigate,
  onSelectPersona,
}: {
  currentPath: string;
  onNavigate: (path: string) => void;
  onSelectPersona: (persona: DemoPersonaKey) => void;
}) {
  const [signInOpen, setSignInOpen] = useState(false);
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navMenuRef = useRef<HTMLDivElement>(null);
  const { t } = useLanguage();

  useEffect(() => {
    if (!signInOpen && !navMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (signInOpen && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setSignInOpen(false);
      }
      if (navMenuOpen && navMenuRef.current && !navMenuRef.current.contains(e.target as Node)) {
        setNavMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSignInOpen(false);
        setNavMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [signInOpen, navMenuOpen]);

  const handleNavItem = (item: { path: string; sectionId?: string }) => {
    setNavMenuOpen(false);
    if (currentPath !== item.path) {
      onNavigate(item.path);
      if (item.sectionId) {
        window.setTimeout(() => {
          document.getElementById(item.sectionId!)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
      return;
    }
    if (item.sectionId) {
      document.getElementById(item.sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navMenuItems: { label: string; path: string; sectionId?: string }[] = [
    { label: t('nav.info'), path: '/info' },
    { label: t('nav.aboutUs'), path: '/info', sectionId: 'about-us' },
    { label: t('nav.workflow'), path: '/workflow' },
    { label: t('nav.whyUs'), path: '/workflow', sectionId: 'privacy' },
  ];

  const roleChoices: {
    persona: DemoPersonaKey;
    title: string;
    description: string;
    icon: typeof User;
  }[] = [
    {
      persona: 'patient_aarav',
      title: t('nav.rolePatient'),
      description: t('nav.rolePatientDesc'),
      icon: User,
    },
    {
      persona: 'dr_sharma',
      title: t('nav.roleDoctor'),
      description: t('nav.roleDoctorDesc'),
      icon: Stethoscope,
    },
    {
      persona: 'nhfr_admin',
      title: t('nav.roleAdmin'),
      description: t('nav.roleAdminDesc'),
      icon: ShieldCheck,
    },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 bg-[#FAF7FC]/94 backdrop-blur-sm border-b border-[#E2D5EA]">
      <div className="max-w-[1240px] mx-auto px-5 lg:px-8 h-[76px] flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 text-left min-w-0 shrink-0 focus-visible:outline-2 focus-visible:outline-[#62317B] rounded"
        >
          <img
            src="/assets/pixiclinic-logo.png"
            alt="PixiClinic & Hospital logo"
            className="h-9 sm:h-10 w-auto object-contain shrink-0"
          />
          <div className="min-w-0 hidden sm:block">
            <div className="flex items-baseline gap-1.5">
              <span className="font-display font-bold text-[1.15rem] tracking-[-0.025em] text-[#3A1C4A] whitespace-nowrap">
                NHRF
              </span>
              <span className="hidden lg:inline text-[12.5px] font-medium text-[#62317B] whitespace-nowrap">
                – National Health Referral System
              </span>
            </div>
            <p className="text-[10.5px] font-medium text-[#62317B] leading-tight whitespace-nowrap">
              Powered by PixiClinic
            </p>
          </div>
        </button>

        <nav className="hidden md:flex items-center gap-8 text-[15px] font-[460] text-[#62317B]">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#3A1C4A] ${
              currentPath === '/' ? 'text-[#62317B] font-semibold' : ''
            }`}
          >
            {t('nav.overview')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/directory')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#3A1C4A] ${
              currentPath === '/directory' ? 'text-[#62317B] font-semibold' : ''
            }`}
          >
            {t('nav.directory')}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative" ref={navMenuRef}>
            <button
              type="button"
              onClick={() => {
                setSignInOpen(false);
                setNavMenuOpen((open) => !open);
              }}
              aria-label={navMenuOpen ? 'Close menu' : 'Open menu'}
              aria-haspopup="menu"
              aria-expanded={navMenuOpen}
              className="w-10 h-10 rounded-full border border-[#D7C7E1] bg-white text-[#3A1C4A] flex items-center justify-center hover:bg-[#F3ECF7] hover:border-[#B99DC9] transition-colors focus-visible:outline-2 focus-visible:outline-[#62317B]"
            >
              {navMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {navMenuOpen && (
              <div
                role="menu"
                aria-label="Site navigation"
                className="absolute right-0 mt-2.5 w-[210px] bg-white border border-[#D7C7E1] rounded-2xl shadow-xl shadow-[#3A1C4A]/10 overflow-hidden z-50"
              >
                <div className="p-1.5 space-y-0.5">
                  {navMenuItems.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      role="menuitem"
                      onClick={() => handleNavItem(item)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left text-[14px] font-medium text-[#3A1C4A] hover:bg-[#F3ECF7] hover:text-[#62317B] transition-colors"
                    >
                      <span>{item.label}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#9D78B4]" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => {
                setNavMenuOpen(false);
                setSignInOpen((open) => !open);
              }}
              aria-haspopup="menu"
              aria-expanded={signInOpen}
              className="ts-button !min-block-size-[2.55rem] !py-2 !px-5 !text-[14px] gap-2"
            >
              <span>{t('nav.signIn')}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  signInOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {signInOpen && (
              <div
                role="menu"
                aria-label={t('nav.chooseRole')}
                className="absolute right-0 mt-2.5 w-[290px] bg-white border border-[#D7C7E1] rounded-2xl shadow-xl shadow-[#3A1C4A]/10 overflow-hidden z-50"
              >
                <div className="px-4 py-3 border-b border-[#EAE0F0] bg-[#F8F4FA]">
                  <p className="text-[12px] font-semibold text-[#3A1C4A]">
                    {t('nav.chooseRole')}
                  </p>
                <p className="text-[11px] text-[#7C5A8E] mt-0.5">
                  NHRF – National Health Referral System
                </p>
              </div>
              <div className="p-1.5 space-y-0.5">
                {roleChoices.map((choice) => {
                  const Icon = choice.icon;
                  return (
                    <button
                      key={choice.persona}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSignInOpen(false);
                        onSelectPersona(choice.persona);
                      }}
                      className="w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-[#F3ECF7] transition-colors group"
                    >
                      <span className="mt-0.5 w-8 h-8 rounded-full bg-[#F2E7F9] text-[#62317B] flex items-center justify-center shrink-0 group-hover:bg-[#62317B] group-hover:text-white transition-colors">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-semibold text-[#3A1C4A] leading-snug">
                          {choice.title}
                        </span>
                        <span className="block text-[12px] text-[#7C5A8E] mt-0.5">
                          {choice.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="px-4 py-2.5 border-t border-[#EAE0F0] bg-[#F8F4FA] flex items-center justify-between text-[12px]">
                <button
                  type="button"
                  onClick={() => {
                    setSignInOpen(false);
                    onNavigate('/demo');
                  }}
                  className="text-[#62317B] font-medium hover:underline"
                >
                  {t('nav.allRoles')}
                </button>
                <ArrowRight className="w-3.5 h-3.5 text-[#62317B]" />
              </div>
            </div>
          )}
          </div>

          <LanguageSwitcher />
        </div>
      </div>
      </header>
      <EmergencyTicker topClass="top-[76px]" zClass="z-20" />
    </>
  );
}

export function LandingPage({
  onNavigate,
  onSelectPersona,
}: {
  onNavigate: (path: string) => void;
  onSelectPersona: (persona: DemoPersonaKey) => void;
}) {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [imgError, setImgError] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    apiRequest<PublicStats>('/api/v1/public/stats').then(setStats).catch(() => {});
  }, []);

  return (
    <div className="bg-[#FAF7FC] text-[#3A1C4A]">
      {/* AdSense-Ready Centered Shell with Reserved Desktop Side Margins */}
      <div className="w-full flex justify-center">
        {/* Left Reserved AdSense Rail (desktop xl+) */}
        <aside
          aria-label="Reserved left margin"
          data-ad-slot="left-rail"
          className="hidden xl:block xl:w-[160px] 2xl:w-[200px] shrink-0"
        >
          <div className="sticky top-[92px] h-[600px] w-[160px] mx-auto" />
        </aside>

        {/* Centered Main Content Container */}
        <div className="flex-1 min-w-0 max-w-[1240px] w-full bg-[#FAF7FC] xl:border-x xl:border-[#EFE7F4]">
          {/* Section 1: Terrain Diagonal Opening */}
          <section className="px-5 lg:px-10 pt-10 pb-14 lg:pt-14 lg:pb-20">
            <div className="max-w-4xl mx-auto text-center space-y-5">
              <div className="space-y-1.5">
                <p className="font-display font-semibold text-[14px] lg:text-[15px] tracking-[0.04em] uppercase text-[#62317B]">
                  {t('hero.eyebrow')}
                </p>
                <p className="text-[16px] lg:text-[18px] italic font-medium text-[#3A1C4A]">
                  {t('hero.quote')}
                </p>
                <p className="text-[13px] font-medium text-[#7C5A8E]">
                  {t('hero.powered')}
                </p>
              </div>

              <h1 className="ts-title text-[clamp(2.35rem,5.4vw,4.5rem)] text-[#3A1C4A]">
                {t('hero.title')}
              </h1>

              <p className="text-[16px] lg:text-[17px] text-[#62317B] leading-[1.6] max-w-[56ch] mx-auto">
                {t('hero.subtitle')}
              </p>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onSelectPersona('patient_aarav')}
                  className="ts-button !px-7 !py-3 !text-[15.5px]"
                >
                  <span>{t('hero.ctaPrimary')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/directory')}
                  className="ts-button-ghost"
                >
                  {t('hero.ctaSecondary')}
                </button>
              </div>
            </div>

            {/* Full-width hero photography frame with calm diagonal route stroke */}
            <div className="mt-10 lg:mt-12 relative rounded-2xl overflow-hidden bg-[#3A1C4A] aspect-[16/9] lg:aspect-[21/9]">
              {!imgError ? (
                <img
                  src="/src/assets/images/hero_clinical_hub_1797575047514.jpg"
                  alt="Clinical referral coordination center"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#62317B] to-[#3A1C4A]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#3A1C4A]/55 via-[#3A1C4A]/10 to-transparent pointer-events-none" />
              <svg
                viewBox="0 0 1200 420"
                preserveAspectRatio="none"
                className="hidden sm:block absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <path
                  d="M -20 355 C 240 315, 340 245, 560 220 C 790 194, 920 115, 1220 65"
                  fill="none"
                  stroke="rgba(255,255,255,0.68)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="terrain-route-line"
                />
                <circle cx="560" cy="220" r="6" fill="#FFFFFF" />
                <circle cx="940" cy="122" r="5" fill="rgba(255,255,255,0.9)" />
              </svg>
              <p className="absolute bottom-5 left-6 right-6 text-[13px] text-white/90 flex flex-wrap items-center justify-between gap-2">
                <span>Referring clinic to confirmed specialist, tracked end to end.</span>
                {stats?.emergencyHubs?.[0] && (
                  <span className="font-mono tabular-nums text-white">
                    24x7 hub: {stats.emergencyHubs[0].name} ({stats.emergencyHubs[0].emergencyPhone})
                  </span>
                )}
              </p>
            </div>
          </section>

          {/* Section 2: Scope / Live Network Strip (Open Hairline Grid, No Cards) */}
          <section id="info" className="scroll-mt-[116px] border-y border-[#E2D5EA] bg-[#F6F1FA]/60">
            <div className="px-5 lg:px-10 py-10 lg:py-12">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-8 gap-x-6 lg:divide-x divide-[#D7C7E1]">
                <div className="lg:pr-6">
                  <p className="font-mono tabular-nums text-[clamp(2rem,3.4vw,3rem)] font-medium tracking-tight text-[#3A1C4A] leading-none">
                    {stats ? stats.verifiedDoctorsCount : '—'}
                  </p>
                  <p className="mt-2.5 text-[14px] text-[#62317B]">{t('stats.specialists')}</p>
                </div>
                <div className="lg:px-8">
                  <p className="font-mono tabular-nums text-[clamp(2rem,3.4vw,3rem)] font-medium tracking-tight text-[#3A1C4A] leading-none">
                    {stats ? stats.verifiedFacilitiesCount : '—'}
                  </p>
                  <p className="mt-2.5 text-[14px] text-[#62317B]">{t('stats.facilities')}</p>
                </div>
                <div className="lg:px-8">
                  <p className="font-mono tabular-nums text-[clamp(2rem,3.4vw,3rem)] font-medium tracking-tight text-[#3A1C4A] leading-none">
                    {stats ? stats.totalReferralsCoordinated : '—'}
                  </p>
                  <p className="mt-2.5 text-[14px] text-[#62317B]">{t('stats.referrals')}</p>
                </div>
                <div className="lg:pl-8">
                  <p className="font-mono tabular-nums text-[clamp(2rem,3.4vw,3rem)] font-medium tracking-tight text-[#62317B] leading-none">
                    {stats ? stats.activeBroadcastsCount : '—'}
                  </p>
                  <p className="mt-2.5 text-[14px] text-[#62317B]">{t('stats.broadcasts')}</p>
                </div>
              </div>
            </div>
          </section>

          {/* Section 3: Minimal Workflow Summary (full details moved to /workflow) */}
          <section id="workflow" className="scroll-mt-[116px] px-5 lg:px-10 py-12 lg:py-14">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <h2 className="ts-title text-[clamp(1.5rem,2.6vw,2.1rem)] text-[#3A1C4A]">
                  {t('workflow.teaserTitle')}
                </h2>
                <p className="text-[14.5px] text-[#62317B] leading-relaxed">
                  {t('workflow.teaserFlow')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/workflow')}
                className="ts-button-ghost shrink-0 inline-flex items-center gap-2 self-start lg:self-auto"
              >
                <span>{t('workflow.teaserCta')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>

          {/* Section 6: Exception — Patient-Choice Fallback */}
          <section className="bg-[#FFF0EE] border-y border-[#FFC8C4]">
            <div className="px-5 lg:px-10 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-3">
                <h2 className="ts-title text-[clamp(1.7rem,3vw,2.5rem)] text-[#62317B]">
                  {t('fallback.title')}
                </h2>
                <p className="text-[16px] text-[#7B3F4A] leading-relaxed max-w-[60ch]">
                  {t('fallback.body')}
                </p>
              </div>
              <div className="lg:col-span-4 lg:text-right">
                <button
                  type="button"
                  onClick={() => onSelectPersona('patient_aarav')}
                  className="ts-button !bg-[#C86774]"
                >
                  <span>{t('fallback.cta')}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Section 7: Consequence — Emergency Bypass */}
          <section className="bg-[#FCEBEC] border-b border-[#EFCFD2]">
            <div className="px-5 lg:px-10 py-12 lg:py-14 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex items-start gap-3.5 max-w-3xl">
                <AlertTriangle className="w-5 h-5 text-[#A62626] mt-0.5 shrink-0" />
                <div>
                  <h2 className="font-display font-semibold text-[18px] text-[#7E1B1B]">
                    {t('emergency.title')}
                  </h2>
                  <p className="mt-1 text-[14.5px] text-[#8F2828] leading-relaxed">
                    {t('emergency.body')}
                  </p>
                </div>
              </div>
              {stats?.emergencyHubs?.[0] && (
                <div className="shrink-0 font-mono tabular-nums text-[14px] font-medium text-[#7E1B1B]">
                  {stats.emergencyHubs[0].name}: {stats.emergencyHubs[0].emergencyPhone}
                </div>
              )}
            </div>
          </section>

          {/* Section 8: Continue */}
          <section className="px-5 lg:px-10 py-16 lg:py-24">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-14 border-b border-[#E2D5EA]">
              <div className="max-w-2xl space-y-4">
                <h2 className="ts-title text-[clamp(2rem,4vw,3.4rem)] text-[#3A1C4A]">
                  {t('continue.title')}
                </h2>
                <p className="text-[16px] text-[#62317B]">
                  {t('continue.body')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectPersona('patient_aarav')}
                  className="ts-button"
                >
                  <span>{t('hero.ctaPrimary')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/demo')}
                  className="ts-button-ghost"
                >
                  {t('nav.allRoles')}
                </button>
              </div>
            </div>

            <footer className="pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[13px] text-[#7C5A8E]">
              <div className="flex items-center gap-3.5">
                <img
                  src="/assets/pixiclinic-logo.png"
                  alt="PixiClinic & Hospital logo"
                  className="h-10 w-auto object-contain shrink-0"
                />
                <div className="space-y-0.5">
                  <p className="font-semibold text-[#3A1C4A]">
                    NHRF – National Health Referral System
                  </p>
                  <p className="italic">
                    &ldquo;For the doctors, by the doctors, and with the doctors.&rdquo;
                  </p>
                  <p className="text-[12px] font-medium text-[#62317B]">
                    Powered by PixiClinic
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <button type="button" onClick={() => onNavigate('/directory')} className="hover:text-[#3A1C4A]">
                  {t('footer.directory')}
                </button>
                <button type="button" onClick={() => onSelectPersona('nhfr_admin')} className="hover:text-[#3A1C4A]">
                  {t('footer.audit')}
                </button>
              </div>
            </footer>
          </section>
        </div>

        {/* Right Reserved AdSense Rail (desktop xl+) */}
        <aside
          aria-label="Reserved right margin"
          data-ad-slot="right-rail"
          className="hidden xl:block xl:w-[160px] 2xl:w-[200px] shrink-0"
        >
          <div className="sticky top-[92px] h-[600px] w-[160px] mx-auto" />
        </aside>
      </div>
    </div>
  );
}

export function PublicWorkflowPage({
  onNavigate,
  onSelectPersona,
}: {
  onNavigate: (path: string) => void;
  onSelectPersona: (persona: DemoPersonaKey) => void;
}) {
  const [activeStop, setActiveStop] = useState(ROUTE_STOPS[1]);
  const [activeRole, setActiveRole] = useState(ROLE_VIEWS[0]);
  const { t } = useLanguage();

  return (
    <div className="bg-[#FAF7FC] text-[#3A1C4A]">
      <div className="max-w-[1240px] mx-auto w-full">
        {/* Workflow Header */}
        <section className="px-5 lg:px-10 pt-10 pb-8 border-b border-[#E2D5EA]">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="text-[13px] font-medium text-[#62317B] hover:underline mb-4 inline-block"
          >
            {t('common.backOverview')}
          </button>
          <h1 className="ts-title text-[clamp(2rem,4vw,3rem)] text-[#3A1C4A]">
            {t('workflow.pageTitle')}
          </h1>
          <p className="mt-2.5 text-[15.5px] text-[#62317B] leading-relaxed max-w-[65ch]">
            {t('workflow.pageSubtitle')}
          </p>
        </section>

        {/* Part 1: Five-Stop Referral Route */}
        <section id="route" className="scroll-mt-[116px] px-5 lg:px-10 py-14 lg:py-20 border-b border-[#E2D5EA]">
          <div className="max-w-2xl">
            <h2 className="ts-title text-[clamp(1.85rem,3.4vw,2.75rem)] text-[#3A1C4A]">
              Every referral follows one visible route.
            </h2>
            <p className="mt-3 text-[15.5px] text-[#62317B] leading-relaxed">
              Select a stop along the path to inspect what changes and which details stay locked at that stage.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-7">
              <div className="relative pl-6 lg:pl-0">
                <div className="lg:hidden absolute left-[7px] top-3 bottom-3 w-[1.5px] bg-[#CCB6DA]" />
                <div className="hidden lg:block absolute left-4 right-4 top-[11px] h-[1.5px] bg-[#CCB6DA]" />
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5 lg:gap-3">
                  {ROUTE_STOPS.map((stop) => {
                    const selected = stop.id === activeStop.id;
                    return (
                      <button
                        key={stop.id}
                        type="button"
                        onClick={() => setActiveStop(stop)}
                        className="group relative flex lg:flex-col items-center lg:items-start gap-4 lg:gap-3 text-left flex-1 focus-visible:outline-2 focus-visible:outline-[#62317B] rounded"
                      >
                        <span
                          className={`relative z-10 w-[22px] h-[22px] rounded-full border-2 flex items-center justify-center transition-colors -ml-[26px] lg:ml-0 shrink-0 ${
                            selected
                              ? 'bg-[#62317B] border-[#62317B]'
                              : 'bg-[#FAF7FC] border-[#9D78B4] group-hover:border-[#62317B]'
                          }`}
                        >
                          {selected && <span className="w-2 h-2 rounded-full bg-white" />}
                        </span>
                        <span
                          className={`text-[15px] transition-colors ${
                            selected
                              ? 'text-[#3A1C4A] font-semibold'
                              : 'text-[#62317B] group-hover:text-[#3A1C4A]'
                          }`}
                        >
                          {stop.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 lg:border-l border-[#E2D5EA] lg:pl-10 space-y-4">
              <h3 className="font-display font-semibold text-[22px] text-[#3A1C4A]">
                {activeStop.label}
              </h3>
              <p className="text-[15.5px] text-[#62317B] leading-relaxed">
                {activeStop.summary}
              </p>
              <p className="pt-3 border-t border-[#EFE7F4] text-[13.5px] text-[#62317B] font-medium">
                {activeStop.visibility}
              </p>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 pt-10 border-t border-[#EFE7F4]">
            {ROUTE_STOPS.map((stop, idx) => (
              <div key={stop.id} className="space-y-2">
                <p className="font-mono text-[12px] font-semibold text-[#62317B]">
                  0{idx + 1}
                </p>
                <h3 className="font-display font-semibold text-[16px] text-[#3A1C4A]">
                  {stop.label}
                </h3>
                <p className="text-[13.5px] text-[#62317B] leading-relaxed">
                  {stop.summary}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Part 2: Four Workspaces Sharing One Live Ledger */}
        <section id="workspaces" className="scroll-mt-[116px] bg-white border-b border-[#E2D5EA]">
          <div className="px-5 lg:px-10 py-14 lg:py-20">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <h2 className="ts-title text-[clamp(1.85rem,3.4vw,2.75rem)] text-[#3A1C4A]">
                  Four workspaces sharing one live ledger.
                </h2>
                <p className="text-[15.5px] text-[#62317B] leading-relaxed">
                  Instead of fragmented phone calls, WhatsApp messages, and paper slips, every participant reads and updates the exact same referral record—scoped strictly to their role and stage permissions.
                </p>
              </div>
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Workspace roles">
                {ROLE_VIEWS.map((role) => {
                  const active = role.persona === activeRole.persona;
                  return (
                    <button
                      key={role.persona}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveRole(role)}
                      className={`px-4 py-2 rounded-full text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#3A1C4A] text-white'
                          : 'bg-[#F3ECF7] text-[#62317B] hover:bg-[#EAE0F0] hover:text-[#3A1C4A]'
                      }`}
                    >
                      {role.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start pt-10 border-t border-[#EFE7F4]">
              <div className="lg:col-span-6 space-y-5">
                <h3 className="font-display font-semibold text-[clamp(1.5rem,2.5vw,2rem)] tracking-[-0.015em] text-[#3A1C4A] leading-tight">
                  {activeRole.heading}
                </h3>
                <p className="text-[16px] text-[#62317B] leading-relaxed max-w-[52ch]">
                  {activeRole.description}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectPersona(activeRole.persona)}
                    className="ts-button"
                  >
                    <span>{activeRole.action}</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 divide-y divide-[#EFE7F4]">
                {activeRole.sees.map((item) => (
                  <div key={item} className="py-4 flex items-start gap-3.5 text-[15px] text-[#3A1C4A]">
                    <CheckCircle2 className="w-[18px] h-[18px] text-[#62317B] mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-8 pt-10 border-t border-[#EFE7F4]">
              {ROLE_VIEWS.map((role) => (
                <div key={role.persona} className="space-y-2.5">
                  <h3 className="font-display font-semibold text-[18px] text-[#3A1C4A]">
                    {role.label}
                  </h3>
                  <p className="text-[14.5px] text-[#62317B] leading-relaxed">
                    {role.description}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectPersona(role.persona)}
                    className="text-[13.5px] font-medium text-[#62317B] hover:underline inline-flex items-center gap-1 pt-1"
                  >
                    <span>{role.action}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Part 3: Detailed Privacy & Consent Boundary */}
        <section id="privacy" className="scroll-mt-[116px] px-5 lg:px-10 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="ts-title text-[clamp(1.85rem,3.4vw,2.75rem)] text-[#3A1C4A]">
                Anonymized until accepted.
              </h2>
              <p className="text-[16px] text-[#62317B] leading-relaxed">
                Unchosen specialists never see personal identifiers or prescription photos. Access unlocks strictly for the clinician who claims the case or is selected by the patient.
              </p>
              <p className="text-[14.5px] text-[#62317B] leading-relaxed">
                Before any broadcast leaves the referring clinic, explicit patient consent is logged. Only minimal clinical triage context is shared with matching NMC-verified specialists in the wave. Once a single specialist accepts—winning an atomic database lock—all other open offers close automatically so sensitive records are never exposed to multiple facilities.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-8 lg:gap-10">
              <div className="pt-5 border-t-2 border-[#CCB6DA] space-y-3">
                <h3 className="font-display font-semibold text-[17px] text-[#3A1C4A]">
                  During broadcast
                </h3>
                <ul className="space-y-2.5 text-[14.5px] text-[#62317B]">
                  <li>Age, sex, city, and specialty</li>
                  <li>Clinical urgency level</li>
                  <li>Anonymized triage summary</li>
                  <li>Whether a prescription is attached</li>
                </ul>
              </div>
              <div className="pt-5 border-t-2 border-[#62317B] space-y-3">
                <h3 className="font-display font-semibold text-[17px] text-[#3A1C4A]">
                  After confirmation
                </h3>
                <ul className="space-y-2.5 text-[14.5px] text-[#3A1C4A]">
                  <li>Full patient name, phone, and ABHA ID</li>
                  <li>Complete clinical notes and short message</li>
                  <li>15-minute signed prescription URL</li>
                  <li>Direct referring clinician contact</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 pt-10 border-t border-[#E2D5EA]">
            <div className="space-y-2">
              <h3 className="font-display font-semibold text-[16px] text-[#3A1C4A]">
                Explicit patient consent
              </h3>
              <p className="text-[14px] text-[#62317B] leading-relaxed">
                Every referral requires a recorded consent confirmation before the broadcast begins, defining the scope of data shared with the receiving clinician.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-display font-semibold text-[16px] text-[#3A1C4A]">
                Time-limited signed URLs
              </h3>
              <p className="text-[14px] text-[#62317B] leading-relaxed">
                Uploaded prescription images remain encrypted and are only served via 15-minute signed URLs to the assigned specialist after acceptance.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-display font-semibold text-[16px] text-[#3A1C4A]">
                Append-only audit trail
              </h3>
              <p className="text-[14px] text-[#62317B] leading-relaxed">
                Every broadcast, view, decline, atomic claim, fallback choice, and outcome note is permanently logged for NHRF governance review.
              </p>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-[#E2D5EA] flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectPersona('patient_aarav')}
              className="ts-button"
            >
              <span>Patient Sign In / Book Appointment</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/directory')}
              className="ts-button-ghost"
            >
              Browse verified directory
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

export function PublicInfoPage({
  onNavigate,
  onSelectPersona,
}: {
  onNavigate: (path: string) => void;
  onSelectPersona: (persona: DemoPersonaKey) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="bg-[#FAF7FC] text-[#3A1C4A]">
      <div className="max-w-[1240px] mx-auto w-full">
        {/* Info Header */}
        <section className="px-5 lg:px-10 pt-10 pb-10 border-b border-[#E2D5EA]">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="text-[13px] font-medium text-[#62317B] hover:underline mb-4 inline-block"
          >
            {t('common.backOverview')}
          </button>
          <h1 className="ts-title text-[clamp(2rem,4vw,3rem)] text-[#3A1C4A]">
            {t('info.title')}
          </h1>
          <p className="mt-2.5 text-[15.5px] text-[#62317B] leading-relaxed max-w-[65ch]">
            {t('info.subtitle')}
          </p>
        </section>

        {/* About Us */}
        <section id="about-us" className="scroll-mt-[116px] px-5 lg:px-10 py-14 lg:py-20 border-b border-[#E2D5EA]">
          <div className="max-w-2xl space-y-4">
            <h2 className="ts-title text-[clamp(1.75rem,3vw,2.4rem)] text-[#3A1C4A]">
              {t('info.aboutTitle')}
            </h2>
            <p className="text-[16px] text-[#62317B] leading-relaxed">
              &ldquo;For the doctors, by the doctors, and with the doctors.&rdquo; Our expert team is here to provide thoughtful, evidence-based care for your entire family—connecting referring clinicians, NMC-verified specialists, patients, and governance teams on one transparent, consent-first referral network.
            </p>
            <p className="text-[13.5px] font-medium tracking-[0.04em] uppercase text-[#C86774] pt-1">
              Empathy &middot; Comfort &middot; Expertise &middot; Family &middot; Hope
            </p>
            <p className="text-[14px] italic text-[#7C5A8E]">
              &ldquo;Care with a Gentle Touch&rdquo; &middot; &ldquo;Healing Begins with Comfort&rdquo;
            </p>
            <div className="pt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/workflow')}
                className="ts-button inline-flex items-center gap-2"
              >
                <span>Open detailed Workflow</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSelectPersona('patient_aarav')}
                className="ts-button-ghost"
              >
                Patient Sign In
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export function PublicDirectoryPage({
  onSelectDoctorForDemo,
}: {
  onSelectDoctorForDemo?: (doc: DirectoryDoctor) => void;
}) {
  const [doctors, setDoctors] = useState<DirectoryDoctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState('ALL');
  const [city, setCity] = useState('ALL');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (specialty !== 'ALL') params.set('specialty', specialty);
    if (city !== 'ALL') params.set('city', city);
    if (search.trim()) params.set('search', search.trim());

    apiRequest<{ doctors: DirectoryDoctor[] }>(`/api/v1/public/directory?${params.toString()}`)
      .then((res) => setDoctors(res.doctors))
      .catch(() => setDoctors([]))
      .finally(() => setLoading(false));
  }, [specialty, city, search]);

  const specialties = ['ALL', 'Cardiology', 'Orthopedics', 'Neurology', 'Oncology', 'Pediatrics', 'Gastroenterology'];
  const cities = ['ALL', 'Bengaluru', 'Mumbai', 'New Delhi', 'Hyderabad'];

  return (
    <div className="max-w-[1280px] mx-auto px-5 lg:px-10 py-10 space-y-8">
      <div className="max-w-2xl">
        <h1 className="ts-title text-[clamp(1.9rem,3.5vw,2.75rem)] text-[#3A1C4A]">
          Verified specialist directory
        </h1>
        <p className="text-[15.5px] text-[#62317B] mt-2.5 leading-relaxed">
          NMC-verified clinicians accepting closed-loop referrals across India. Zero commissions or paid ranking.
        </p>
      </div>

      {/* Clean Open Filter Strip */}
      <div className="py-4 border-y border-[#E2D5EA] grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-[#7C5A8E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search doctor name, hospital, or sub-specialty..."
            className="nhfr-field h-10 pl-10 pr-3"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            className="nhfr-field h-10 px-3"
          >
            {specialties.map((s) => (
              <option key={s} value={s}>
                {s === 'ALL' ? 'All specialties' : s}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="nhfr-field h-10 px-3"
          >
            {cities.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All cities' : c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Open Ledger Results */}
      {loading ? (
        <div className="divide-y divide-[#EAE0F0]">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse bg-[#F6F1FA]/60 my-2 rounded-xl" />
          ))}
        </div>
      ) : doctors.length === 0 ? (
        <div className="py-16 text-center text-[15px] text-[#7C5A8E]">
          No verified specialists match the selected filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
          {doctors.map((doc) => (
            <article
              key={doc.id}
              className="pt-5 border-t border-[#D7C7E1] flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display font-semibold text-[18px] text-[#3A1C4A] leading-snug">
                      {doc.fullName}
                    </h2>
                    <p className="text-[13.5px] text-[#62317B] font-medium mt-0.5">
                      {doc.specialty} · {doc.subSpecialty}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-[#F3E9FA] text-[#62317B] shrink-0">
                    <ShieldCheck className="w-3 h-3" />
                    Verified
                  </span>
                </div>

                <div className="mt-4 space-y-1.5 text-[13.5px] text-[#62317B]">
                  <p className="flex items-center gap-2">
                    <Building2 className="w-3.5 h-3.5 text-[#7C5A8E] shrink-0" />
                    <span className="truncate">{doc.facilityName}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#7C5A8E] shrink-0" />
                    <span>
                      {doc.city}, {doc.state}
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#7C5A8E] shrink-0" />
                    <span className="font-mono tabular-nums">{doc.emergencyPhone}</span>
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-[12.5px] text-[#7C5A8E] pt-3 border-t border-[#EFE7F4]">
                  <span className="font-mono tabular-nums">{doc.registrationNumber}</span>
                  <span className="font-mono tabular-nums font-medium text-[#3A1C4A]">
                    ₹{doc.consultationFeeInr} · ★ {doc.ratingAvg}
                  </span>
                </div>

                {onSelectDoctorForDemo && (
                  <button
                    type="button"
                    onClick={() => onSelectDoctorForDemo(doc)}
                    className="ts-button w-full !min-block-size-[2.5rem] !text-[13px]"
                  >
                    <span>Choose this doctor</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function DemoRolesPage({ onSelectPersona }: { onSelectPersona: (persona: DemoPersonaKey) => void }) {
  return (
    <main className="max-w-[720px] mx-auto px-5 lg:px-10 py-14 lg:py-20">
      <h1 className="ts-title text-[clamp(2rem,3.6vw,2.9rem)] text-[#3A1C4A]">Choose a demo role</h1>
      <p className="mt-3 text-[15.5px] text-[#62317B]">Try the referral workflow with fictional data.</p>
      <div className="mt-7 divide-y divide-[#E2D5EA] rounded-2xl border border-[#E2D5EA] bg-white overflow-hidden">
        {PERSONA_OPTIONS.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => onSelectPersona(option.key)}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F6F1FA] transition-colors"
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-[#3A1C4A]">{option.label}</span>
              <span className="block text-[13px] text-[#7C5A8E] mt-0.5">{option.sub}</span>
            </span>
            <ArrowRight className="w-4 h-4 shrink-0 text-[#62317B]" />
          </button>
        ))}
      </div>
    </main>
  );
}
