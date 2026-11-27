/**
 * R17 (d): WCAG 2.x contrast of every text/background pair the app actually uses, in BOTH palettes.
 * Colours come from the real hook (useDynamicColors), so pageBg/cardBg resolve exactly as in the app.
 * Pairs and their usage sites were found by grep (25 Nov): text colours used are onSurface (60),
 * onSurfaceVariant (77), error (15), primary (7), onPrimary (1), brand.enrolled (2), brand.lifeRed (5);
 * backgrounds are cardBg (43), pageBg (41), surfaceVariant (18), primary (9), errorContainer (4),
 * primaryContainer (2).
 * Thresholds (AA): normal text 4.5:1; LARGE text 3:1 = ≥ 24 px, or ≥ 18.66 px bold. Large here: the red
 * brand titles (typeScale.headlineSmall, 24 px, bold 700). UI components 3:1: the input border.
 */
import { act, renderHook } from '@testing-library/react-native';
import { useDynamicColors } from '../../src/ui/theme/useThemeColors';
import { useThemeStore } from '../../src/model/store/themeStore';
import { brand } from '../../src/ui/theme/colors';
import { AA, contrastRatio } from '../../test-utils/contrast';

type Palette = ReturnType<typeof useDynamicColors>;
function paletteFor(mode: 'light' | 'dark'): Palette {
  act(() => useThemeStore.getState().setPreference(mode));
  const { result, unmount } = renderHook(() => useDynamicColors());
  const p = result.current;
  unmount();
  return p;
}

// [label, kind, foreground, background, usage]
type Pair = [string, keyof typeof AA, (p: Palette) => string, (p: Palette) => string, string];
const PAIRS: Pair[] = [
  ['primary text on page', 'normal', (p) => p.colors.onSurface, (p) => p.pageBg, 'screen text, e.g. headings and list rows'],
  ['primary text on card', 'normal', (p) => p.colors.onSurface, (p) => p.cardBg, 'EventCard title, settings rows'],
  ['secondary text on page', 'normal', (p) => p.colors.onSurfaceVariant, (p) => p.pageBg, 'section labels, empty states'],
  ['secondary text on card', 'normal', (p) => p.colors.onSurfaceVariant, (p) => p.cardBg, 'EventCard meta (date, place)'],
  ['secondary text on chip', 'normal', (p) => p.colors.onSurfaceVariant, (p) => p.colors.surfaceVariant, 'date chip, avatar initials placeholders'],
  ['error text on page', 'normal', (p) => p.colors.error, (p) => p.pageBg, 'field errors on forms'],
  ['error text on card', 'normal', (p) => p.colors.error, (p) => p.cardBg, 'field errors inside cards'],
  ['error text on error banner', 'normal', (p) => p.colors.error, (p) => p.colors.errorContainer, 'Home/sign-in error banner'],
  ['button text on primary button', 'normal', (p) => p.colors.onPrimary, (p) => p.colors.primary, 'Retry and submit buttons'],
  ['link text on page', 'normal', (p) => p.colors.primary, (p) => p.pageBg, 'sign-in toggle, Forgot Password? link'],
  ['link text on card', 'normal', (p) => p.colors.primary, (p) => p.cardBg, 'association name on event details'],
  ['initials on avatar', 'normal', (p) => p.colors.primary, (p) => p.colors.primaryContainer, 'attendee avatar initials'],
  ['price text on card', 'normal', () => brand.enrolled, (p) => p.cardBg, 'EventCard price (brand.enrolled, 14 px semibold)'],
  ['brand title on page (large)', 'large', () => brand.lifeRed, (p) => p.pageBg, 'red "Uni.Events" titles (24 px bold)'],
  ['input border on card (UI)', 'ui', (p) => p.colors.outlineVariant, (p) => p.cardBg, 'TextInput borders (24 uses)'],
];

const results: string[] = [];
afterAll(() => {
  act(() => useThemeStore.getState().setPreference('system'));
  // eslint-disable-next-line no-console
  console.log(`=== contrast (AA: normal 4.5, large 3, ui 3) ===\n| theme | pair | fg | bg | ratio | needed | result |\n|---|---|---|---|---|---|---|\n${results.join('\n')}`);
});

// Known failures (theme:label), each documented as a finding:
const KNOWN_FAILING = new Set([
  // finding 40: price text #4CAF50 on the light card is 2.57:1 (needs 4.5)
  'light:price text on card',
  // finding 41: input border on the light card is 1.58:1 (needs 3)
  'light:input border on card (UI)',
  // finding 41: input border on the dark card is 1.74:1 (needs 3)
  'dark:input border on card (UI)',
]);

describe.each(['light', 'dark'] as const)('R17 contrast, %s theme', (mode) => {
  const known = (pair: Pair) => KNOWN_FAILING.has(`${mode}:${pair[0]}`);
  const check = (label: string, kind: keyof typeof AA, fg: Pair[2], bg: Pair[3]) => {
    const p = paletteFor(mode);
    const ratio = contrastRatio(fg(p), bg(p));
    results.push(`| ${mode} | ${label} | ${fg(p)} | ${bg(p)} | ${ratio.toFixed(2)} | ${AA[kind]} | ${ratio >= AA[kind] ? 'pass' : 'FAIL'} |`);
    expect(ratio).toBeGreaterThanOrEqual(AA[kind]);
  };
  it.each(PAIRS.filter((pr) => !known(pr)))('%s (%s) meets AA', check);
  // findings 40-41: the pairs in KNOWN_FAILING above
  it.failing.each(PAIRS.filter(known))('%s (%s) meets AA', check);
});
