/**
 * R19 C9: auth gate. A signed-out user opening reset-password is not redirected to /sign-in;
 * every other route still redirects when signed out. TDD red phase.
 * Spec: docs/testing/requirements.md (R19). Technique: EP over route x session (4 x 2 = 8 cells).
 *
 * getAuthRedirect is the gate logic extracted from app/_layout.tsx so it can be tested without
 * a Supabase session (the layout skips the gate under USE_LOCAL_DATA). The red-phase stub always
 * returns '/sign-in', which is today's behaviour for a signed-out user. So the two cells whose
 * correct answer is '/sign-in' pass, as characterisation, and the other six fail.
 */
import { AuthRedirect, getAuthRedirect } from '../../src/ui/navigation/authGate';

const CELLS: [route: string, segments: string[], hasSession: boolean, expected: AuthRedirect][] = [
  ['sign-in', ['sign-in'], false, null],
  ['sign-in', ['sign-in'], true, '/(tabs)'],
  ['reset-password', ['reset-password'], false, null], // C9: the deep link must be reachable signed out
  ['reset-password', ['reset-password'], true, null], // don't bounce mid-recovery once the session is set
  ['tabs', ['(tabs)'], false, '/sign-in'],
  ['tabs', ['(tabs)'], true, null],
  ['other (event-details)', ['event-details', '[id]'], false, '/sign-in'],
  ['other (event-details)', ['event-details', '[id]'], true, null],
];

describe('R19 C9: getAuthRedirect(route, session)', () => {
  it.each(CELLS)('route %s (segments %j), signed in %s -> %s', (_route, segments, hasSession, expected) => {
    expect(getAuthRedirect(segments, hasSession)).toBe(expected);
  });
});
