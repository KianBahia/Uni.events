/**
 * R18: interactive elements have an accessible name and a role. Render-based audit
 * (test-utils/a11yAudit.ts) over every screen the existing screen tests render, with the same setup
 * (local fakes + simulateLogin, route params, the pushTokens mock for Settings, the Supabase session
 * mock for ResetPassword); no new fixtures. Oracle (docs/testing/requirements.md R18): every interactive
 * element (press handler, button/link/switch/checkbox/tab role, TextInput, Switch) has a non-empty
 * accessible name (accessibilityLabel, else its text; icon-mock text ignored; TextInputs may use a
 * placeholder) AND an accessibilityRole (TextInputs: implied). One `it` per screen; a table in afterAll.
 */
import React from 'react';
import { act, render } from '@testing-library/react-native';
import { auditA11y, A11yReport } from '../../test-utils/a11yAudit';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';
import { supabase } from '../../src/model/db/supabaseClient';
import { pinDate, unpinDate } from '../../test-utils/pinnedDate';

jest.mock('../../src/model/notifications/pushTokens', () => ({
  savePushToken: jest.fn().mockResolvedValue({ success: true }),
  removePushToken: jest.fn().mockResolvedValue({ success: true }),
}));

type Setup = () => void;
const asUser = (id: string): Setup => () => userRepositoryLocal.simulateLogin(id);
const withParams = (params: Record<string, string>, user = 'user101'): Setup => () => {
  userRepositoryLocal.simulateLogin(user);
  jest.spyOn(require('expo-router'), 'useLocalSearchParams').mockReturnValue(params);
};

// [screen, module path, setup]: the same setups the screen tests use (__tests__/screens/*).
const SCREENS: Array<[string, string, Setup]> = [
  ['Sign-in', '../../app/sign-in', () => undefined],
  // Finding 48: Home hides ended events; "now" is pinned before the seeded events (unpinned in afterEach).
  ['Home', '../../app/(tabs)/index', () => { pinDate('2025-11-01T00:00:00.000Z'); asUser('user101')(); }],
  ['Associations', '../../app/(tabs)/associations', asUser('user101')],
  ['Calendar', '../../app/(tabs)/calendar', asUser('user101')],
  ['Profile', '../../app/(tabs)/profile', asUser('user101')],
  ['Event details', '../../app/event-details/[id]/index', withParams({ id: '1' })],
  ['Association details', '../../app/association/[id]', withParams({ id: 'asso-sat' })],
  ['Settings', '../../app/settings/index', asUser('user101')],
  ['Change password', '../../app/settings/change-password', asUser('user101')],
  ['Manage profile', '../../app/settings/manage-profile', asUser('user101')],
  ['Manage friends', '../../app/settings/manage-friends', asUser('user101')],
  ['Notifications', '../../app/settings/notifications', asUser('user101')],
  ['Admin console', '../../app/admin/index', asUser('user202')],
  ['Reset password', '../../app/reset-password', () => {
    // As in ResetPasswordScreen.test.tsx: a valid recovery link, and setSession succeeds.
    jest.spyOn(require('expo-router'), 'useLocalSearchParams').mockReturnValue({
      '#': 'access_token=AT123&expires_in=3600&refresh_token=RT456&token_type=bearer&type=recovery',
    });
    (supabase.auth.setSession as unknown as jest.Mock).mockResolvedValue({ data: { session: {}, user: {} }, error: null });
  }],
];

const rows: Array<[string, A11yReport]> = [];
const settle = () => act(async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); });

afterEach(() => { jest.restoreAllMocks(); unpinDate(); });
afterAll(() => {
  const lines = rows.map(([s, r]) =>
    `| ${s} | ${r.interactive} | ${r.missingName} | ${r.missingRole} | ${r.placeholderOnly} | ${r.issues.slice(0, 4).map((i) => `${i.what}${i.missingName ? ' (no name)' : ''}`).join('; ')}${r.issues.length > 4 ? ` … +${r.issues.length - 4}` : ''} |`);
  const total = rows.reduce((t, [, r]) => ({ i: t.i + r.interactive, n: t.n + r.missingName, ro: t.ro + r.missingRole }), { i: 0, n: 0, ro: 0 });
  // eslint-disable-next-line no-console
  console.log(`=== R18 accessibility audit ===\n| screen | interactive | missing name | missing role | inputs named by placeholder only | example offenders |\n|---|---|---|---|---|---|\n${lines.join('\n')}\n| **total** | ${total.i} | ${total.n} | ${total.ro} | | |`);
});

// Screens with known audit failures (findings 42-43); only "Manage friends" passes today.
const KNOWN_FAILING = new Set([
  // finding 42-43: password eye toggle unnamed; links/buttons without role
  'Sign-in',
  // finding 43: filter tabs and event cards without role
  'Home',
  // finding 43: filter tabs and club cards without role
  'Associations',
  // finding 42-43: month arrows unnamed; 46 day cells without role
  'Calendar',
  // finding 42-43: settings gear and edit icon unnamed; buttons without role
  'Profile',
  // finding 42-43: one icon button unnamed; buttons without role
  'Event details',
  // finding 42-43: social-link icons unnamed; buttons without role
  'Association details',
  // finding 42-43: dark-mode switch unnamed; rows without role
  'Settings',
  // finding 42-43: password eye toggles unnamed; buttons without role
  'Change password',
  // finding 42-43: photo and clear icons unnamed; buttons without role
  'Manage profile',
  // finding 42: notification switches unnamed
  'Notifications',
  // finding 42-43: "add" icon button unnamed; club rows without role
  'Admin console',
  // finding 43: submit button without role
  'Reset password',
]);
const audit = async (screen: string, modulePath: string, setup: Setup) => {
    setup();
    const Screen = require(modulePath).default;
    const { UNSAFE_root, unmount } = render(<Screen />);
    await settle();
    const report = auditA11y(UNSAFE_root);
    rows.push([screen, report]);
    unmount();
    expect({ missingName: report.missingName, missingRole: report.missingRole }).toEqual({ missingName: 0, missingRole: 0 });
};

describe('R18 every interactive element has an accessible name and a role', () => {
  it.each(SCREENS.filter(([s]) => !KNOWN_FAILING.has(s)))('%s', audit);
  // findings 42-43: the screens in KNOWN_FAILING above
  it.failing.each(SCREENS.filter(([s]) => KNOWN_FAILING.has(s)))('%s', audit);
});
