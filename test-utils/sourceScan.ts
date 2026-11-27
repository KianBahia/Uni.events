/// <reference types="node" />
// Static source scans for the R16 (i18n) and R17 (colour literal) audits. Uses the TypeScript compiler
// API (already a dependency) to parse .ts/.tsx into a real AST, so JSX text, JSX attributes and call
// expressions are found as syntax, not by regex over the raw text.
//
// Limits (stated in the tests): only STATIC literals are seen. Text assembled in variables, template
// literals with expressions, or strings coming from other modules (e.g. mock data) are not detected;
// dynamic i18n keys (t(`a.${b}`)) are reported as "dynamic, not checked".
import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';

export const REPO_ROOT = path.join(__dirname, '..');

export function listSourceFiles(dirs: string[], excludeDirs: string[] = []): string[] {
  const out: string[] = [];
  const excluded = excludeDirs.map((d) => path.join(REPO_ROOT, d));
  const visit = (abs: string) => {
    if (excluded.some((e) => abs === e || abs.startsWith(e + path.sep))) return;
    const stat = fs.statSync(abs);
    if (stat.isDirectory()) {
      for (const name of fs.readdirSync(abs)) visit(path.join(abs, name));
    } else if (/\.(ts|tsx)$/.test(abs) && !/\.d\.ts$/.test(abs)) {
      out.push(abs);
    }
  };
  for (const d of dirs) visit(path.join(REPO_ROOT, d));
  return out.sort();
}

export function parse(file: string): ts.SourceFile {
  const text = fs.readFileSync(file, 'utf8');
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
}

export function walk(node: ts.Node, visit: (n: ts.Node) => void) {
  visit(node);
  node.forEachChild((c) => walk(c, visit));
}

export const rel = (file: string) => path.relative(REPO_ROOT, file);
const lineOf = (sf: ts.SourceFile, n: ts.Node) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

export interface Hit {
  file: string;
  line: number;
  kind: string;
  text: string;
}

const stringValue = (n: ts.Node | undefined): string | null =>
  n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) ? n.text : null;

const propName = (n: ts.PropertyName | ts.JsxAttributeName): string =>
  ts.isIdentifier(n) || ts.isStringLiteral(n) ? n.text : n.getText();

// ── i18n: translate-call keys ─────────────────────────────────────────
export interface KeyUse { key: string | null; file: string; line: number; expr: string }

/** t('key'), i18n.t('key'), anything.t('key'). key = null when the first argument isn't a static string. */
export function findTranslateKeys(files: string[]): KeyUse[] {
  const uses: KeyUse[] = [];
  for (const file of files) {
    const sf = parse(file);
    walk(sf, (n) => {
      if (!ts.isCallExpression(n)) return;
      const callee = n.expression;
      const isT = (ts.isIdentifier(callee) && callee.text === 't') ||
        (ts.isPropertyAccessExpression(callee) && callee.name.text === 't');
      if (!isT || n.arguments.length === 0) return;
      uses.push({ key: stringValue(n.arguments[0]), file: rel(file), line: lineOf(sf, n), expr: n.getText(sf).slice(0, 80) });
    });
  }
  return uses;
}

// ── i18n: hard-coded user-visible literals ─────────────────────────────
// JSX attributes whose string value is shown to (or read out to) the user.
const USER_PROP = /^(placeholder|title|label|accessibilityLabel|accessibilityHint|subtitle|message|emptyText|headerTitle|headerBackTitle|tabBarLabel|description)$|Label$/;
// Object properties that are user-visible when written as literals in screen code (navigator options).
const USER_OPTION = /^(title|headerTitle|headerBackTitle|tabBarLabel)$/;
const HAS_LETTER = /\p{L}/u;

/** Literal user-visible text in JSX, in user-facing props, in navigator options and in Alert.alert(). */
export function findHardcodedStrings(files: string[], allowed: (text: string) => boolean): Hit[] {
  const hits: Hit[] = [];
  for (const file of files) {
    const sf = parse(file);
    const add = (n: ts.Node, kind: string, raw: string) => {
      const text = raw.replace(/\s+/g, ' ').trim();
      if (!text || !HAS_LETTER.test(text) || allowed(text)) return;
      hits.push({ file: rel(file), line: lineOf(sf, n), kind, text });
    };
    walk(sf, (n) => {
      if (ts.isJsxText(n)) add(n, 'jsx-text', n.text);
      else if (ts.isJsxExpression(n) && n.parent && (ts.isJsxElement(n.parent) || ts.isJsxFragment(n.parent))) {
        const v = stringValue(n.expression);
        if (v !== null) add(n, 'jsx-text', v);
      } else if (ts.isJsxAttribute(n) && USER_PROP.test(propName(n.name))) {
        const init = n.initializer;
        const v = init && ts.isJsxExpression(init) ? stringValue(init.expression) : stringValue(init);
        if (v !== null) add(n, `prop ${propName(n.name)}`, v);
      } else if (ts.isPropertyAssignment(n) && USER_OPTION.test(propName(n.name))) {
        const v = stringValue(n.initializer);
        if (v !== null) add(n, `option ${propName(n.name)}`, v);
      } else if (ts.isCallExpression(n) && n.expression.getText(sf) === 'Alert.alert') {
        n.arguments.slice(0, 2).forEach((a, i) => {
          const v = stringValue(a);
          if (v !== null) add(a, i === 0 ? 'Alert title' : 'Alert message', v);
        });
        const buttons = n.arguments[2];
        if (buttons && ts.isArrayLiteralExpression(buttons)) {
          for (const b of buttons.elements) {
            if (!ts.isObjectLiteralExpression(b)) continue;
            for (const p of b.properties) {
              if (ts.isPropertyAssignment(p) && propName(p.name) === 'text') {
                const v = stringValue(p.initializer);
                if (v !== null) add(p, 'Alert button', v);
              }
            }
          }
        }
      }
    });
  }
  return hits;
}

// ── R17: colour literals ────────────────────────────────────────────────
const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FUNC = /^(?:rgba?|hsla?)\(/i;
const NAMED = new Set(['white', 'black', 'red', 'green', 'blue', 'gray', 'grey', 'yellow', 'orange', 'purple', 'pink', 'transparent', 'silver', 'navy', 'teal', 'maroon', 'lime', 'aqua', 'fuchsia', 'olive']);

export interface ColourHit extends Hit { prop: string }

/** Every string literal that is a colour, with the property or JSX attribute it is assigned to. */
export function findColourLiterals(files: string[]): ColourHit[] {
  const hits: ColourHit[] = [];
  for (const file of files) {
    const sf = parse(file);
    walk(sf, (n) => {
      const v = stringValue(n);
      if (v === null) return;
      const value = v.trim();
      if (!(HEX.test(value) || FUNC.test(value) || NAMED.has(value.toLowerCase()))) return;
      let prop = '';
      const p = n.parent;
      if (p && ts.isPropertyAssignment(p)) prop = propName(p.name);
      else if (p && ts.isJsxAttribute(p)) prop = propName(p.name);
      else if (p && ts.isJsxExpression(p) && p.parent && ts.isJsxAttribute(p.parent)) prop = propName(p.parent.name);
      hits.push({ file: rel(file), line: lineOf(sf, n), kind: 'colour', text: value, prop });
    });
  }
  return hits;
}

export function groupByFile<T extends Hit>(hits: T[], fmt: (h: T) => string): string {
  const byFile = new Map<string, T[]>();
  for (const h of hits) byFile.set(h.file, [...(byFile.get(h.file) ?? []), h]);
  return [...byFile.entries()]
    .map(([f, hs]) => `${f} (${hs.length})\n${hs.map((h) => `  ${h.line}: ${fmt(h)}`).join('\n')}`)
    .join('\n');
}
