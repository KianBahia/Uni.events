/**
 * R17 (e): colour literals outside the theme. Every literal colour in app/ and src/ui/ outside
 * src/ui/theme/ is a place the dark (or light) palette cannot reach. Found with the TypeScript AST
 * (test-utils/sourceScan.ts): hex (#rgb, #rgba, #rrggbb, #rrggbbaa), rgb()/rgba()/hsl()/hsla(), and named
 * colours ('white', 'black', …). Asserts zero outside the reasoned allow-list below; lists them per file.
 */
import { ColourHit, findColourLiterals, groupByFile, listSourceFiles } from '../../test-utils/sourceScan';

// Allowed without a theme token, each with a reason.
const ALLOWED: Array<{ why: string; test: (h: ColourHit) => boolean }> = [
  { why: "'transparent' has no colour, so it is correct in both themes", test: (h) => h.text.toLowerCase() === 'transparent' },
  { why: 'shadows are dark in both themes (shadowColor)', test: (h) => h.prop === 'shadowColor' },
  { why: 'black scrims/overlays with alpha (rgba(0,0,0,a)) darken content in both themes', test: (h) => /^rgba\(\s*0\s*,\s*0\s*,\s*0\s*,/.test(h.text) },
  { why: 'the EPFL logo is a fixed brand artwork', test: (h) => h.file === 'src/ui/components/EPFLLogo.tsx' },
];

describe('R17 (e) no colour literals outside the theme', () => {
  // finding 38: 76 colour literals in 20 files outside the theme
  it.failing('zero colour literals in app/ and src/ui/ outside src/ui/theme/ (beyond the allow-list)', () => {
    const all = findColourLiterals(listSourceFiles(['app', 'src/ui'], ['src/ui/theme']));
    const offenders = all.filter((h) => !ALLOWED.some((a) => a.test(h)));
    const files = new Set(offenders.map((h) => h.file));
    // eslint-disable-next-line no-console
    console.log(`=== colour literals outside the theme: ${offenders.length} in ${files.size} files (allowed: ${all.length - offenders.length}) ===\n${groupByFile(offenders, (h) => `${h.prop || '(value)'}: ${h.text}`)}`);
    expect(offenders.length).toBe(0);
  });
});
