import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { canOpenWorkspace, demoRoleForPath, getPageTitle } from '../src/App.tsx';
import { AppShell, getNavForRole, PERSONA_OPTIONS } from '../src/components/layout/AppShell.tsx';
import { EmergencyTicker } from '../src/components/layout/EmergencyTicker.tsx';
import { StatusBadge, UrgencyBadge } from '../src/components/referrals/StatusBadge.tsx';
import { LanguageProvider, LANGUAGE_OPTIONS, translate, TRANSLATIONS, type AppLanguage } from '../src/lib/i18n.tsx';
import { ROUTE_STOPS_BY_LANG, ROLE_VIEWS_BY_LANG, WORKFLOW_COPY_BY_LANG } from '../src/lib/public-copy.ts';
import { DemoRolesPage, LandingPage, PublicHeader, PublicInfoPage, PublicWorkflowPage } from '../src/pages/PublicPages.tsx';
import { DoctorDashboardPage, NewReferralPage } from '../src/pages/DoctorPages.tsx';
import { PatientDashboardPage } from '../src/pages/PatientPages.tsx';
import { ProviderAssignedPage, ProviderPoolPage } from '../src/pages/ProviderPages.tsx';
import { AdminVerificationPage, AdminReferralsPage, AdminRulesPage, AdminAnalyticsPage } from '../src/pages/AdminPages.tsx';
import type { ActiveActor, ReferralStatus, ReferralUrgency } from '../src/types/nhfr.ts';

const languages = LANGUAGE_OPTIONS.map(({ code }) => code);
const nav = { onNavigate: () => {}, onSelectPersona: () => {} };
const toast = { onToast: () => {} };
const render = (lang: AppLanguage, node: ReactElement) => renderToStaticMarkup(createElement(LanguageProvider, { initialLanguage: lang, children: node }));
const contains = (html: string, value: string) => {
  const escaped = value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;');
  assert.ok(html.includes(escaped), `Missing rendered text: ${value}`);
};

test('all three languages have the same complete dictionary and workflow structure', () => {
  const keys = Object.keys(TRANSLATIONS.en).sort();
  const stopIds = ['created', 'broadcast', 'claim', 'attended', 'closed'];
  const roles = ['dr_sharma', 'dr_patel', 'patient_aarav', 'nhfr_admin'];
  for (const lang of languages) {
    assert.deepEqual(Object.keys(TRANSLATIONS[lang]).sort(), keys);
    for (const key of keys) assert.ok(TRANSLATIONS[lang][key]?.trim(), `${lang}:${key}`);
    assert.deepEqual(ROUTE_STOPS_BY_LANG[lang].map(stop => stop.id), stopIds);
    assert.deepEqual(ROLE_VIEWS_BY_LANG[lang].map(role => role.persona), roles);
    assert.equal(WORKFLOW_COPY_BY_LANG[lang].duringList.length, 4);
    assert.equal(WORKFLOW_COPY_BY_LANG[lang].afterList.length, 4);
    assert.equal(WORKFLOW_COPY_BY_LANG[lang].pillars.length, 3);
    for (const role of ROLE_VIEWS_BY_LANG[lang]) assert.ok(role.action && role.description && role.sees.length > 0);
  }
});

test('localized public pages preserve the demo entry and emergency notice; no Google account flow', () => {
  for (const lang of languages) {
    const header = render(lang, createElement(PublicHeader, { currentPath: '/', ...nav }));
    contains(header, 'NHRS');
    contains(header, translate(lang, 'nav.signIn'));
    contains(header, translate(lang, 'ticker.text'));
    const landing = render(lang, createElement(LandingPage, nav));
    contains(landing, translate(lang, 'demo.fictional'));
    contains(landing, translate(lang, 'hero.title'));
    contains(landing, translate(lang, 'hero.ctaPrimary'));
    assert.ok(!landing.includes('Google sign-in'));
    const demo = render(lang, createElement(DemoRolesPage, { onSelectPersona: nav.onSelectPersona }));
    contains(demo, translate(lang, 'demo.fictional'));
    for (const persona of PERSONA_OPTIONS) contains(demo, translate(lang, `persona.${persona.key}`));
    const workflow = render(lang, createElement(PublicWorkflowPage, nav));
    contains(workflow, WORKFLOW_COPY_BY_LANG[lang].routeTitle);
    for (const stop of ROUTE_STOPS_BY_LANG[lang]) contains(workflow, stop.label);
    for (const role of ROLE_VIEWS_BY_LANG[lang]) contains(workflow, role.label);
    const info = render(lang, createElement(PublicInfoPage, nav));
    contains(info, WORKFLOW_COPY_BY_LANG[lang].infoMission);
  }
});

test('receiving doctors retain sent referrals and referral creation routes after localization', () => {
  for (const lang of languages) {
    const t = (key: string) => translate(lang, key);
    for (const [route, key] of [
      ['/provider/referrals/new', 'doctorNew'], ['/doctor/referrals/new', 'doctorNew'],
      ['/provider/sent', 'providerSent'], ['/provider/referrals/123', 'doctorBroadcast'],
      ['/patient/referrals/123/choose', 'patientChoose'], ['/admin/referrals', 'adminAssignments'],
    ]) assert.equal(getPageTitle(route, t), t(`pageTitle.${key}`));
    for (const route of ['/provider/referrals/new', '/provider/referrals/abc', '/provider/sent', '/provider/assigned']) assert.ok(canOpenWorkspace(route, 'RECEIVING_DOCTOR'));
    assert.equal(canOpenWorkspace('/admin/referrals', 'PATIENT'), false);
    assert.equal(canOpenWorkspace('/provider/sent', 'REFERRING_DOCTOR'), false);
    assert.equal(demoRoleForPath('/provider/pool', 'dr_nair'), 'dr_nair');
    assert.equal(demoRoleForPath('/provider/referrals/new', null), 'dr_patel');
    assert.equal(demoRoleForPath('/admin/referrals', 'patient_aarav'), 'nhfr_admin');
    assert.equal(demoRoleForPath('/demo', 'dr_nair'), null);
    assert.ok(getNavForRole('RECEIVING_DOCTOR').some(item => item.path === '/provider/sent'));
    const actor: ActiveActor = { userId: 'demo', email: 'demo@example.org', fullName: 'Demo specialist', role: 'RECEIVING_DOCTOR' };
    const shell = render(lang, createElement(AppShell, { actor, currentPath: '/provider/sent', pageTitle: t('pageTitle.providerSent'), notifications: [], activePersona: 'dr_nair', onNavigate: nav.onNavigate, onSwitchPersona: nav.onSelectPersona, onMarkAllRead: () => {}, onExit: () => {}, children: createElement('div', null, 'workspace') }));
    for (const key of ['nav.sentReferrals', 'nav.newReferral', 'role.RECEIVING_DOCTOR', 'shell.exitWorkspace', 'ticker.text']) contains(shell, t(key));
  }
});

test('all referral and urgency badges are translated without changing enum values', () => {
  const statuses: ReferralStatus[] = ['BROADCASTING', 'ACCEPTED', 'PATIENT_CHOICE_OPEN', 'PATIENT_SELECTED', 'ATTENDED', 'CLOSED', 'EMERGENCY_BYPASS', 'CANCELLED'];
  const urgencies: ReferralUrgency[] = ['EMERGENCY', 'URGENT', 'ROUTINE'];
  for (const lang of languages) {
    for (const status of statuses) contains(render(lang, createElement(StatusBadge, { status })), translate(lang, `status.${status}`));
    for (const urgency of urgencies) contains(render(lang, createElement(UrgencyBadge, { urgency })), translate(lang, `urgency.${urgency}`));
    contains(render(lang, createElement(EmergencyTicker)), translate(lang, 'ticker.alert'));
  }
});

test('translated workspace pages render using the existing workflow contracts', () => {
  for (const lang of languages) {
    const pages: [ReactElement, string][] = [
      [createElement(DoctorDashboardPage, { onNavigate: nav.onNavigate, workspace: '/doctor' }), 'pageTitle.doctorDashboard'],
      [createElement(DoctorDashboardPage, { onNavigate: nav.onNavigate, workspace: '/provider' }), 'pageTitle.providerSent'],
      [createElement(NewReferralPage, { onNavigate: nav.onNavigate, ...toast, workspace: '/provider' }), 'pageTitle.doctorNew'],
      [createElement(ProviderPoolPage, { onNavigate: nav.onNavigate, ...toast }), 'pageTitle.providerPool'],
      [createElement(ProviderAssignedPage, { onNavigate: nav.onNavigate }), 'pageTitle.providerAssigned'],
      [createElement(PatientDashboardPage, { onNavigate: nav.onNavigate }), 'pageTitle.patientDashboard'],
      [createElement(AdminVerificationPage, toast), 'pageTitle.adminVerification'],
      [createElement(AdminReferralsPage, toast), 'pageTitle.adminAssignments'],
    ];
    for (const [page, key] of pages) contains(render(lang, page), translate(lang, key));
    // These data-dependent pages may initially show loading states; they must still render safely.
    assert.ok(render(lang, createElement(AdminRulesPage, toast)));
    assert.ok(render(lang, createElement(AdminAnalyticsPage, toast)));
  }
});
