/** AST-backed duplicate constant, duplicate helper signature, and structural code-clone detector. */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import process from "node:process";
import ts from "typescript";

const ROOT = process.cwd();
const WINDOW_TOKENS = 65;
const MIN_CLONE_LINES = 9;
const IGNORED_DIRS = new Set(["node_modules", ".git", "dist", "artifacts", ".verify-reports"]);
const DOM_ALIAS_RE = /^(?:TAG|CLS|ATTR|CSS|MINI|BG|INK|BTN|LBL)_|^(?:el|btn|clamp|lerp|wp|fmt|cssId|CSS_ID|ensureStyles|sendJson|OVERWORLD_ZONE_ID|MODE_SERVER|SVG_NS)$/;

function walkTsFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) walkTsFiles(full, out);
    else if (/\.(?:ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".test.ts") && !entry.name.endsWith(".d.ts")) out.push(full);
  }
  return out;
}

function tokenizeSlice(sliceText, sf, startOffset) {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, sliceText);
  const tokens = [];
  for (let tok = scanner.scan(); tok !== ts.SyntaxKind.EndOfFileToken; tok = scanner.scan()) {
    const line = sf.getLineAndCharacterOfPosition(startOffset + scanner.getTokenPos()).line + 1;
    let sym = String(tok);
    if (tok === ts.SyntaxKind.Identifier) sym = "ID";
    else if (tok === ts.SyntaxKind.NumericLiteral) sym = `N:${scanner.getTokenText()}`;
    else if (tok === ts.SyntaxKind.StringLiteral || tok === ts.SyntaxKind.NoSubstitutionTemplateLiteral) sym = "STR";
    tokens.push({ sym, line });
  }
  return tokens;
}

function pushLoc(map, key, loc) {
  const list = map.get(key) ?? [];
  list.push(loc);
  map.set(key, list);
}

function recordWindowClones(opts) {
  let lastReportEnd = -1;
  for (let i = 0; i + WINDOW_TOKENS <= opts.toks.length; i += 6) {
    const startLine = opts.toks[i].line;
    const endLine = opts.toks[i + WINDOW_TOKENS - 1].line;
    if (endLine - startLine + 1 < MIN_CLONE_LINES) continue;
    const sig = opts.toks.slice(i, i + WINDOW_TOKENS).map((t) => t.sym).join(" ");
    const hash = createHash("sha1").update(sig).digest("hex").slice(0, 12);
    const prev = opts.hashes.get(hash);
    if (prev && prev.rel !== opts.rel && i > lastReportEnd) {
      opts.clones.push(`${prev.rel}:${prev.line} <-> ${opts.rel}:${startLine}-${endLine} (${WINDOW_TOKENS} tokens)`);
      lastReportEnd = i + WINDOW_TOKENS;
    } else if (!prev) opts.hashes.set(hash, { rel: opts.rel, line: startLine });
  }
}

function inspectFnDecl(opts) {
  const { stmt, sf, rel, state } = opts;
  if (!stmt.name || !stmt.body || stmt.body.statements.length < 2) return;
  const name = stmt.name.text;
  if (!DOM_ALIAS_RE.test(name)) {
    const bodyHash = createHash("sha1").update(stmt.body.getText(sf).replace(/\s+/g, " ")).digest("hex").slice(0, 10);
    pushLoc(state.fns, `${name}#${bodyHash}`, `${rel}:${sf.getLineAndCharacterOfPosition(stmt.getStart()).line + 1}`);
  }
  recordWindowClones({ rel, toks: tokenizeSlice(stmt.body.getText(sf), sf, stmt.body.getStart()), hashes: state.hashes, clones: state.clones });
}

function recordStringConst(opts) {
  const { d, sf, rel, state } = opts;
  if (!ts.isStringLiteral(d.initializer) || d.initializer.text.length < 3 || d.initializer.text.startsWith("#")) return;
  pushLoc(state.consts, `${d.name.text}=${JSON.stringify(d.initializer.text)}`, `${rel}:${sf.getLineAndCharacterOfPosition(d.getStart()).line + 1}`);
}

function recordFnInitializer(opts) {
  const { init, sf, rel, state } = opts;
  const isFn = ts.isArrowFunction(init) || ts.isFunctionExpression(init);
  if (isFn && ts.isBlock(init.body)) {
    recordWindowClones({ rel, toks: tokenizeSlice(init.body.getText(sf), sf, init.body.getStart()), hashes: state.hashes, clones: state.clones });
  }
}

function inspectVarDecl(opts) {
  const { d, sf, rel, state } = opts;
  if (!ts.isIdentifier(d.name) || !d.initializer || DOM_ALIAS_RE.test(d.name.text)) return;
  recordStringConst(opts);
  recordFnInitializer({ init: d.initializer, sf, rel, state });
}

function scanFileAst(file, state) {
  const text = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const rel = relative(ROOT, file).split(sep).join("/");
  for (const stmt of sf.statements) {
    if (ts.isFunctionDeclaration(stmt)) inspectFnDecl({ stmt, sf, rel, state });
    else if (ts.isVariableStatement(stmt)) for (const d of stmt.declarationList.declarations) inspectVarDecl({ d, sf, rel, state });
  }
}

function formatIssues(state) {
  const issues = [];
  for (const [k, locs] of state.consts) if (locs.length > 1) issues.push(`Duplicate constant '${k}': ${locs.join(", ")}`);
  for (const [fn, locs] of state.fns) if (locs.length > 1) issues.push(`Duplicate function '${fn.split("#")[0]}': ${locs.join(", ")}`);
  for (const c of state.clones) issues.push(`Duplicate code block: ${c}`);
  return issues;
}

function main() {
  const roots = readdirSync(resolve(ROOT, "packages"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => resolve(ROOT, "packages", d.name, "src"));
  const files = roots.flatMap((r) => walkTsFiles(r)).sort();
  const state = { consts: new Map(), fns: new Map(), hashes: new Map(), clones: [] };
  for (const file of files) scanFileAst(file, state);
  const issues = formatIssues(state);
  if (issues.length > 0) {
    for (const err of issues) console.error(`[lint:duplication] FAIL: ${err}`);
    process.exit(1);
  }
  console.log(`[lint:duplication] PASS (${files.length} TS source files checked)`);
}

main();
