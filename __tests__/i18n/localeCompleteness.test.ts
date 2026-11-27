/// <reference types="node" />
/**
 * R16: i18n complete across 6 locales (static, unit). Measurable oracle (docs/testing/requirements.md R16):
 *   (a) every locale has exactly en's deep key set;  (b) no empty values (values identical to en are
 *   reported as information only);  (c) the same {{placeholder}} set per key in every locale;
 *   (d) every static key used in code (t('…') / i18n.t('…') in app/ and src/) exists in en (unused keys:
 *   information);  (e) zero hard-coded user-visible literals in app/ and src/ui/ outside ALLOWED below.
 * Parsing: TypeScript compiler API (test-utils/sourceScan.ts). Limits: only static literals are seen;
 * dynamic keys (template literals) are listed as "dynamic, not checked"; text built in variables or
 * coming from data is not detected.
 * Setup facts: i18next + react-i18next (src/i18n.ts), language from the device (expo-localization);
 * changeLanguage() and AppLanguage's appLanguageFromTag() have no caller (dead code, reported in the
 * docs, not tested here).
 */
import * as fs from 'fs';
import * as path from 'path';
import { findHardcodedStrings, findTranslateKeys, groupByFile, listSourceFiles, REPO_ROOT } from '../../test-utils/sourceScan';

const LOCALES = ['en', 'fr', 'de', 'it', 'es', 'ja'] as const;
type Tree = { [k: string]: string | Tree };
const load = (l: string): Tree => JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src/locales', l, 'translation.json'), 'utf8'));
const flatten = (o: Tree, prefix = ''): Record<string, string> =>
  Object.entries(o).reduce<Record<string, string>>((acc, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return typeof v === 'string' ? { ...acc, [key]: v } : { ...acc, ...flatten(v, key) };
  }, {});
const flat = Object.fromEntries(LOCALES.map((l) => [l, flatten(load(l))])) as Record<(typeof LOCALES)[number], Record<string, string>>;
const base = flat.en;
const baseKeys = Object.keys(base).sort();
const placeholders = (s: string) => [...s.matchAll(/{{\s*([\w.]+)\s*}}/g)].map((m) => m[1]).sort();

// Hard-coded text allowed without a translation key. Keep this short and give a reason for each.
const ALLOWED_EXACT = new Set<string>([
  'Uni.Events', // brand name, identical in every language
  'EPFL', // university name / logo text
  'CHF', // ISO currency code
  'YYYY-MM-DD', // date format hint
  'HH:MM', // time format hint
]);
const ALLOWED_PATTERN = [
  /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/, // example e-mail addresses in placeholders, e.g. you@epfl.ch
  /^https?:\/\//, // URLs
];
const allowed = (t: string) => ALLOWED_EXACT.has(t) || ALLOWED_PATTERN.some((r) => r.test(t));

const log = (title: string, body: string) => {
  // eslint-disable-next-line no-console
  console.log(`=== ${title} ===\n${body}`);
};

describe('R16 (a) the same keys in every locale', () => {
  it.each(LOCALES.filter((l) => l !== 'en'))('%s has exactly en\'s keys', (l) => {
    const keys = Object.keys(flat[l]);
    const missing = baseKeys.filter((k) => !(k in flat[l]));
    const extra = keys.filter((k) => !(k in base));
    if (missing.length || extra.length) log(`${l}: missing ${missing.length}, extra ${extra.length}`, [...missing.map((k) => `  - ${k}`), ...extra.map((k) => `  + ${k}`)].join('\n'));
    expect({ missing, extra }).toEqual({ missing: [], extra: [] });
  });
});

describe('R16 (b) no empty values (identical-to-en values reported as information)', () => {
  it('no locale has an empty string', () => {
    const empty = LOCALES.flatMap((l) => Object.entries(flat[l]).filter(([, v]) => v.trim() === '').map(([k]) => `${l}: ${k}`));
    const identical = LOCALES.filter((l) => l !== 'en').map((l) => `${l}: ${Object.entries(flat[l]).filter(([k, v]) => base[k] === v).length} of ${baseKeys.length} identical to en`);
    log('values identical to en (information)', identical.join('\n'));
    expect(empty).toEqual([]);
  });
});

describe('R16 (c) placeholders match', () => {
  it('every key has the same {{placeholder}} set in every locale', () => {
    const mismatches = LOCALES.filter((l) => l !== 'en').flatMap((l) =>
      baseKeys.filter((k) => k in flat[l] && placeholders(flat[l][k]).join() !== placeholders(base[k]).join())
        .map((k) => `${l}: ${k}  en{${placeholders(base[k])}} vs {${placeholders(flat[l][k])}}`));
    if (mismatches.length) log('placeholder mismatches', mismatches.join('\n'));
    expect(mismatches).toEqual([]);
  });
});

describe('R16 (d) every key used in code exists', () => {
  const uses = findTranslateKeys(listSourceFiles(['app', 'src']));
  it('every static t()/i18n.t() key in app/ and src/ exists in en (unused keys: information)', () => {
    const staticUses = uses.filter((u) => u.key !== null);
    const missing = staticUses.filter((u) => !(u.key! in base) && !baseKeys.some((k) => k.startsWith(`${u.key}.`)));
    const dynamic = uses.filter((u) => u.key === null);
    const used = new Set(staticUses.map((u) => u.key));
    const unused = baseKeys.filter((k) => !used.has(k));
    log('translate calls', `${staticUses.length} static (${used.size} distinct keys), ${dynamic.length} dynamic (not checked):\n${dynamic.map((d) => `  ${d.file}:${d.line} ${d.expr}`).join('\n')}`);
    log('unused en keys (information)', `${unused.length} of ${baseKeys.length}`);
    if (missing.length) log('keys used in code but missing from en', missing.map((m) => `  ${m.file}:${m.line} ${m.key}`).join('\n'));
    expect(missing.map((m) => m.key)).toEqual([]);
  });
});

describe('R16 (e) no hard-coded user-visible strings', () => {
  // finding 36: 194 hard-coded user-visible strings in 41 files
  it.failing('zero literals in JSX text, user-facing props, navigator options and Alert.alert in app/ and src/ui/', () => {
    const hits = findHardcodedStrings(listSourceFiles(['app', 'src/ui']), allowed);
    const files = new Set(hits.map((h) => h.file));
    log(`hard-coded user-visible strings: ${hits.length} in ${files.size} files`, groupByFile(hits, (h) => `[${h.kind}] ${JSON.stringify(h.text)}`));
    expect(hits.length).toBe(0);
  });
});
