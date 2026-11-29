#!/usr/bin/env node
// Cyclomatic complexity per function for src/ and app/ (code review, docs/testing/code-review.md).
// Uses the TypeScript compiler API (already a dependency). Read-only: it only parses files and prints.
//
// Score = 1 + decision points inside the function body, where a decision point is:
//   if, ?: (conditional expression), &&, ||, ??, case (not default), catch,
//   for, for-in, for-of, while, do-while.
// Nested functions (arrows, function expressions, methods) are scored on their own and NOT added to
// the enclosing function, so a component's JSX callbacks don't inflate the component itself.
// `&&=`, `||=` and `??=` count as decisions too.
//
// Usage: node scripts/review/complexity.js [--top N] [--threshold T]
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const ROOT = path.join(__dirname, '..', '..');
const DIRS = ['src', 'app'];
const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : dflt;
};
const TOP = opt('--top', 15);
const THRESHOLD = opt('--threshold', 10);

function listFiles(dir) {
  const out = [];
  const visit = (abs) => {
    for (const name of fs.readdirSync(abs)) {
      const p = path.join(abs, name);
      if (fs.statSync(p).isDirectory()) visit(p);
      else if (/\.(ts|tsx)$/.test(name) && !/\.d\.ts$/.test(name)) out.push(p);
    }
  };
  visit(path.join(ROOT, dir));
  return out;
}

const isFunctionLike = (n) =>
  ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) ||
  ts.isMethodDeclaration(n) || ts.isGetAccessorDeclaration(n) || ts.isSetAccessorDeclaration(n) ||
  ts.isConstructorDeclaration(n);

const DECISION_OPS = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken,
]);

function isDecision(n) {
  switch (n.kind) {
    case ts.SyntaxKind.IfStatement:
    case ts.SyntaxKind.ConditionalExpression:
    case ts.SyntaxKind.CaseClause:
    case ts.SyntaxKind.CatchClause:
    case ts.SyntaxKind.ForStatement:
    case ts.SyntaxKind.ForInStatement:
    case ts.SyntaxKind.ForOfStatement:
    case ts.SyntaxKind.WhileStatement:
    case ts.SyntaxKind.DoStatement:
      return true;
    case ts.SyntaxKind.BinaryExpression:
      return DECISION_OPS.has(n.operatorToken.kind);
    default:
      return false;
  }
}

/** A readable name for a function node. */
function nameOf(fn, sf) {
  if (fn.name && (ts.isIdentifier(fn.name) || ts.isStringLiteral(fn.name))) return fn.name.text;
  if (ts.isConstructorDeclaration(fn)) return 'constructor';
  const p = fn.parent;
  if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text;
  if (p && ts.isPropertyAssignment(p)) return p.name.getText(sf);
  if (p && ts.isExportAssignment(p)) return 'default export';
  if (p && ts.isParenthesizedExpression(p) && p.parent && ts.isCallExpression(p.parent) && p.parent.expression === p) {
    // (async () => { ... })() — name it after the function it runs in
    let up = p.parent.parent;
    while (up && !isFunctionLike(up)) up = up.parent;
    const host = up && up.parent && ts.isCallExpression(up.parent) ? up.parent.expression.getText(sf) : up ? nameOf(up, sf) : 'module';
    return `<IIFE in ${host}>`;
  }
  if (p && ts.isCallExpression(p)) {
    // e.g. useCallback(() => ..., deps) assigned to a variable, or arr.map(() => ...)
    const full = p.expression.getText(sf).replace(/\s+/g, ' ');
    const callee = ts.isPropertyAccessExpression(p.expression) ? `…${p.expression.name.text}` : full.slice(0, 40);
    const gp = p.parent;
    if (gp && ts.isVariableDeclaration(gp) && ts.isIdentifier(gp.name)) return `${gp.name.text} (${callee} callback)`;
    return `<${callee} callback>`;
  }
  if (p && ts.isJsxExpression(p) && p.parent && ts.isJsxAttribute(p.parent)) return `<${p.parent.name.getText(sf)} handler>`;
  return '<anonymous>';
}

function scoreFunction(fn) {
  let score = 1;
  const visit = (n) => {
    if (n !== fn && isFunctionLike(n)) return; // nested function: scored separately
    if (isDecision(n)) score++;
    n.forEachChild(visit);
  };
  fn.forEachChild(visit);
  return score;
}

const results = [];
let fileCount = 0;
for (const dir of DIRS) {
  for (const file of listFiles(dir)) {
    fileCount++;
    const text = fs.readFileSync(file, 'utf8');
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const walk = (n) => {
      if (isFunctionLike(n) && n.body) {
        const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
        const endLine = sf.getLineAndCharacterOfPosition(n.getEnd()).line + 1;
        results.push({ file: path.relative(ROOT, file), line, lines: endLine - line + 1, name: nameOf(n, sf), score: scoreFunction(n) });
      }
      n.forEachChild(walk);
    };
    walk(sf);
  }
}

results.sort((a, b) => b.score - a.score || a.file.localeCompare(b.file) || a.line - b.line);
const over = results.filter((r) => r.score > THRESHOLD);
const scores = results.map((r) => r.score).sort((a, b) => a - b);
const median = scores.length ? scores[Math.floor((scores.length - 1) / 2)] : 0;

console.log(`Cyclomatic complexity (1 + decision points; nested functions scored separately)`);
console.log(`Scope: ${DIRS.join(', ')} | ${fileCount} files | ${results.length} functions | median ${median} | max ${scores[scores.length - 1] ?? 0}`);
console.log(`Threshold for flagging: > ${THRESHOLD} -> ${over.length} function(s) flagged`);
console.log('');
console.log(`Top ${TOP}:`);
console.log(`${'#'.padStart(3)}  ${'score'.padStart(5)}  ${'lines'.padStart(5)}  flag  location / function`);
results.slice(0, TOP).forEach((r, i) => {
  console.log(`${String(i + 1).padStart(3)}  ${String(r.score).padStart(5)}  ${String(r.lines).padStart(5)}  ${r.score > THRESHOLD ? ' >T ' : '    '}  ${r.file}:${r.line}  ${r.name}`);
});
if (over.length > TOP) {
  console.log('');
  console.log(`Also over the threshold (ranks ${TOP + 1}-${over.length}):`);
  over.slice(TOP).forEach((r) => console.log(`       ${String(r.score).padStart(5)}  ${r.file}:${r.line}  ${r.name}`));
}
