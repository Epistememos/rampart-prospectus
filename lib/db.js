// SQLite storage, using Node's built-in node:sqlite (Node 22.13+ / 24).
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DEFAULT_RULES, clone } from '../public/shared.js';
import { DEFAULT_MODEL, LIMITS, costOf } from './models.js';

const file = process.env.DATABASE_FILE || path.resolve('data', 'deal-desk.db');
fs.mkdirSync(path.dirname(file), { recursive: true });
export const db = new DatabaseSync(file);
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, website TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL, created_by TEXT, active_n INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS rule_versions (
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE, n INTEGER NOT NULL,
  rules TEXT NOT NULL, instruction TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '',
  diff TEXT NOT NULL DEFAULT '[]', created_at INTEGER NOT NULL, created_by TEXT,
  PRIMARY KEY (client_id, n)
);
CREATE TABLE IF NOT EXISTS team_rulebook (
  n INTEGER PRIMARY KEY AUTOINCREMENT, rules TEXT NOT NULL, instruction TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '', diff TEXT NOT NULL DEFAULT '[]', created_at INTEGER NOT NULL, created_by TEXT
);
CREATE TABLE IF NOT EXISTS due_diligence (
  client_id TEXT PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
  result TEXT NOT NULL, sources TEXT NOT NULL, verification TEXT NOT NULL DEFAULT '{}',
  review TEXT NOT NULL DEFAULT '{}', ran_at INTEGER NOT NULL, ran_by TEXT, usage TEXT
);
CREATE TABLE IF NOT EXISTS workflows (
  client_id TEXT PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
  result TEXT NOT NULL, built_at INTEGER NOT NULL, built_by TEXT, rules_n INTEGER
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL, updated_by TEXT
);
-- One row per Claude call, kept when a prospect is deleted (no foreign key).
-- cost is USD at list prices when the call was made, or NULL if the price is unknown.
CREATE TABLE IF NOT EXISTS api_calls (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, user TEXT, kind TEXT NOT NULL,
  client_id TEXT, client_name TEXT, model TEXT, status TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0,
  cache_read INTEGER NOT NULL DEFAULT 0, cache_write INTEGER NOT NULL DEFAULT 0,
  searches INTEGER NOT NULL DEFAULT 0, fetches INTEGER NOT NULL DEFAULT 0, cost REAL,
  estimated INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS api_calls_client ON api_calls (client_id);
-- Direct links between two prospects, found when someone asks for a relations
-- check. Directed types (owns, supplies) read a -> b. status: suggested,
-- confirmed or dismissed; a dismissed link is kept so it is not suggested again.
-- evidence is a snapshot of the research facts it rests on.
CREATE TABLE IF NOT EXISTS relations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  a TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  b TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  type TEXT NOT NULL, label TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '',
  evidence TEXT NOT NULL DEFAULT '[]', basis TEXT NOT NULL, confidence TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'suggested', found_at INTEGER NOT NULL, found_by TEXT,
  reviewed_at INTEGER, reviewed_by TEXT
);
CREATE INDEX IF NOT EXISTS relations_a ON relations (a);
CREATE INDEX IF NOT EXISTS relations_b ON relations (b);
-- Live calls: the transcript (lines of { t, who, text }, t = ms from the start),
-- the coach's tips and scorecard while it runs, and the summary at the end.
CREATE TABLE IF NOT EXISTS calls (
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL, started_by TEXT, ended_at INTEGER, mode TEXT NOT NULL, language TEXT NOT NULL,
  transcript TEXT NOT NULL DEFAULT '[]', tips TEXT NOT NULL DEFAULT '[]', scorecard TEXT, heard TEXT NOT NULL DEFAULT '[]', summary TEXT
);
CREATE INDEX IF NOT EXISTS calls_client ON calls (client_id);
-- The last relations check of each prospect.
CREATE TABLE IF NOT EXISTS relation_checks (
  client_id TEXT PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
  checked_at INTEGER NOT NULL, checked_by TEXT, compared INTEGER NOT NULL, found INTEGER NOT NULL, known INTEGER NOT NULL
);
`);

const J = (s, d = null) => { try { return s == null ? d : JSON.parse(s); } catch { return d; } };
const now = () => Date.now();

// Team-wide Claude settings. Until someone saves them, CLAUDE_MODEL (if set) or
// the default model is used for everything.
export function getSettings() {
  const r = db.prepare("SELECT * FROM settings WHERE key = 'ai'").get();
  const model = process.env.CLAUDE_MODEL || DEFAULT_MODEL;
  const def = { researchModel: model, writingModel: model, maxSearches: LIMITS.searches.def, maxFetches: LIMITS.fetches.def };
  return { ...def, ...(r ? J(r.value, {}) : {}), updatedAt: r ? r.updated_at : null, updatedBy: r ? r.updated_by : null };
}
export function saveSettings(s, user) {
  db.prepare(`INSERT INTO settings (key, value, updated_at, updated_by) VALUES ('ai', ?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at, updated_by=excluded.updated_by`)
    .run(JSON.stringify(s), now(), user);
  return getSettings();
}

// API cost log. usage.cost, when present, was summed request by request as the
// responses arrived (exact for Haiku 5.5's per-request pricing); otherwise the
// cost is estimated from the totals.
const callCost = (u) => ('cost' in u ? u.cost : costOf(u.model, u));
export function logCall({ kind, user, clientId, clientName, status, usage, at = now(), estimated = false }) {
  const u = usage || {}, n = (k) => Math.max(0, Math.round(Number(u[k]) || 0));
  db.prepare(`INSERT INTO api_calls (at, user, kind, client_id, client_name, model, status, input_tokens, output_tokens, cache_read, cache_write, searches, fetches, cost, estimated)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(at, user || null, kind, clientId || null, clientName || null, u.model || null, status,
      n('input_tokens'), n('output_tokens'), n('cache_read_input_tokens'), n('cache_creation_input_tokens'),
      n('web_search_requests'), n('web_fetch_requests'), callCost(u), estimated ? 1 : 0);
}
// Research runs from before the cost log saved only their totals: add each to the
// log once, as an estimate. Only the latest run of each prospect was kept.
function backfillResearch() {
  const rows = db.prepare(`SELECT d.client_id, d.ran_at, d.ran_by, d.usage, c.name FROM due_diligence d JOIN clients c ON c.id = d.client_id
    WHERE d.usage IS NOT NULL AND NOT EXISTS (SELECT 1 FROM api_calls a WHERE a.kind = 'research' AND a.client_id = d.client_id AND a.at = d.ran_at)`).all();
  for (const r of rows) {
    const u = J(r.usage); if (!u || !u.model) continue;
    logCall({ kind: 'research', user: r.ran_by, clientId: r.client_id, clientName: r.name, status: 'done', usage: u, at: r.ran_at, estimated: !('cost' in u) });
  }
}
export function costs({ limit = 300 } = {}) {
  const d = new Date(), monthStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const sum = (where, ...args) => db.prepare(`SELECT COALESCE(SUM(cost), 0) AS usd, COUNT(*) AS n FROM api_calls ${where}`).get(...args);
  const research = db.prepare("SELECT COALESCE(AVG(cost), 0) AS avg, COUNT(*) AS n FROM api_calls WHERE kind = 'research' AND status = 'done' AND cost IS NOT NULL").get();
  const calls = db.prepare('SELECT * FROM api_calls ORDER BY at DESC, id DESC LIMIT ?').all(limit).map((r) => ({
    at: r.at, user: r.user, kind: r.kind, clientId: r.client_id, clientName: r.client_name, model: r.model, status: r.status,
    inputTokens: r.input_tokens, outputTokens: r.output_tokens, cacheRead: r.cache_read, cacheWrite: r.cache_write,
    searches: r.searches, fetches: r.fetches, cost: r.cost, estimated: !!r.estimated,
  }));
  return {
    month: sum('WHERE at >= ?', monthStart).usd, all: sum('').usd, count: sum('').n,
    researchAvg: research.avg, researchCount: research.n, unpriced: sum('WHERE cost IS NULL').n, calls,
  };
}

export function teamRulebook() {
  const r = db.prepare('SELECT * FROM team_rulebook ORDER BY n DESC LIMIT 1').get();
  return r ? { n: r.n, rules: J(r.rules), instruction: r.instruction, summary: r.summary, createdAt: r.created_at, createdBy: r.created_by }
    : { n: 0, rules: clone(DEFAULT_RULES), instruction: '', summary: 'Built-in standard rulebook', createdAt: null, createdBy: null };
}
export function teamHistory() {
  return db.prepare('SELECT n, instruction, summary, created_at, created_by FROM team_rulebook ORDER BY n DESC LIMIT 50').all()
    .map((r) => ({ n: r.n, instruction: r.instruction, summary: r.summary, createdAt: r.created_at, createdBy: r.created_by }));
}
export function saveTeamRulebook({ rules, instruction, summary, diff, user }) {
  db.prepare('INSERT INTO team_rulebook (rules, instruction, summary, diff, created_at, created_by) VALUES (?,?,?,?,?,?)')
    .run(JSON.stringify(rules), instruction || '', summary || '', JSON.stringify(diff || []), now(), user);
  return teamRulebook();
}

export function listClients() {
  return db.prepare(`SELECT c.id, c.name, c.website, c.created_at, c.created_by, d.ran_at
    FROM clients c LEFT JOIN due_diligence d ON d.client_id = c.id ORDER BY c.created_at DESC`).all()
    .map((r) => ({ id: r.id, name: r.name, website: r.website, createdAt: r.created_at, createdBy: r.created_by, researchedAt: r.ran_at }));
}
export function createClient({ name, website, user }) {
  const id = 'c' + crypto.randomBytes(6).toString('hex');
  const base = teamRulebook();
  db.exec('BEGIN');
  try {
    db.prepare('INSERT INTO clients (id, name, website, created_at, created_by, active_n) VALUES (?,?,?,?,?,1)').run(id, name, website || '', now(), user);
    db.prepare('INSERT INTO rule_versions (client_id, n, rules, instruction, summary, created_at, created_by) VALUES (?,?,?,?,?,?,?)')
      .run(id, 1, JSON.stringify(base.rules), 'Started from the team rulebook' + (base.n ? ' (version ' + base.n + ').' : '.'), 'Starting version', now(), user);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return id;
}
export function deleteClient(id) { db.prepare('DELETE FROM clients WHERE id = ?').run(id); }

// Older research runs saved no cost: estimate it from their totals for display.
const withCost = (u) => (u && !('cost' in u) ? { ...u, cost: costOf(u.model, u), costEstimated: true } : u);

export function getClient(id) {
  const c = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
  if (!c) return null;
  const versions = db.prepare('SELECT * FROM rule_versions WHERE client_id = ? ORDER BY n').all(id).map((v) => ({
    n: v.n, rules: J(v.rules), instruction: v.instruction, summary: v.summary, diff: J(v.diff, []), createdAt: v.created_at, createdBy: v.created_by,
  }));
  const d = db.prepare('SELECT * FROM due_diligence WHERE client_id = ?').get(id);
  const w = db.prepare('SELECT * FROM workflows WHERE client_id = ?').get(id);
  const apiCost = db.prepare('SELECT COALESCE(SUM(cost), 0) AS usd FROM api_calls WHERE client_id = ?').get(id).usd;
  const chk = db.prepare('SELECT * FROM relation_checks WHERE client_id = ?').get(id);
  return {
    client: { id: c.id, name: c.name, website: c.website, createdAt: c.created_at, createdBy: c.created_by, activeN: c.active_n, apiCost },
    versions,
    relations: listRelations({ clientId: id, withDismissed: true }),
    relCheck: chk ? { at: chk.checked_at, by: chk.checked_by, compared: chk.compared, found: chk.found, known: chk.known } : null,
    dd: d ? { result: J(d.result), sources: J(d.sources, []), verification: J(d.verification, {}), review: J(d.review, {}), ranAt: d.ran_at, ranBy: d.ran_by, usage: withCost(J(d.usage)) } : null,
    wf: w ? { result: J(w.result), builtAt: w.built_at, builtBy: w.built_by, rulesN: w.rules_n } : null,
  };
}
export function activeVersion(id) {
  const c = db.prepare('SELECT active_n FROM clients WHERE id = ?').get(id);
  if (!c) return null;
  const v = db.prepare('SELECT * FROM rule_versions WHERE client_id = ? AND n = ?').get(id, c.active_n);
  return v ? { n: v.n, rules: J(v.rules) } : null;
}
export function saveVersion(id, { rules, instruction, summary, diff, user }) {
  db.exec('BEGIN');
  try {
    const n = (db.prepare('SELECT MAX(n) AS m FROM rule_versions WHERE client_id = ?').get(id).m || 0) + 1;
    db.prepare('INSERT INTO rule_versions (client_id, n, rules, instruction, summary, diff, created_at, created_by) VALUES (?,?,?,?,?,?,?,?)')
      .run(id, n, JSON.stringify(rules), instruction || '', summary || '', JSON.stringify(diff || []), now(), user);
    db.prepare('UPDATE clients SET active_n = ? WHERE id = ?').run(n, id);
    db.exec('COMMIT');
    return n;
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export function useVersion(id, n) {
  const ok = db.prepare('SELECT 1 FROM rule_versions WHERE client_id = ? AND n = ?').get(id, n);
  if (!ok) return false;
  db.prepare('UPDATE clients SET active_n = ? WHERE id = ?').run(n, id);
  return true;
}
// A prospect added without a website takes the one its research found.
const site = (u) => String(u || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').slice(0, 200);
function fillWebsite(id, result) {
  const w = site(result && result.company && result.company.website);
  if (w) db.prepare("UPDATE clients SET website = ? WHERE id = ? AND website = ''").run(w, id);
}
function backfillWebsites() {
  for (const r of db.prepare("SELECT c.id, d.result FROM clients c JOIN due_diligence d ON d.client_id = c.id WHERE c.website = ''").all()) fillWebsite(r.id, J(r.result));
}
export function saveDD(id, { result, sources, verification, user, usage }) {
  fillWebsite(id, result);
  db.prepare(`INSERT INTO due_diligence (client_id, result, sources, verification, review, ran_at, ran_by, usage) VALUES (?,?,?,?,'{}',?,?,?)
    ON CONFLICT(client_id) DO UPDATE SET result=excluded.result, sources=excluded.sources, verification=excluded.verification,
    review='{}', ran_at=excluded.ran_at, ran_by=excluded.ran_by, usage=excluded.usage`)
    .run(id, JSON.stringify(result), JSON.stringify(sources), JSON.stringify(verification), now(), user, JSON.stringify(usage || null));
}
export function setReview(id, factId, value) {
  const d = db.prepare('SELECT review FROM due_diligence WHERE client_id = ?').get(id);
  if (!d) return false;
  const r = J(d.review, {});
  if (value === 'ok' || value === 'no') r[factId] = value; else delete r[factId];
  db.prepare('UPDATE due_diligence SET review = ? WHERE client_id = ?').run(JSON.stringify(r), id);
  return true;
}
export function getDD(id) { const d = getClient(id); return d && d.dd; }
export function saveWF(id, { result, user, rulesN }) {
  db.prepare(`INSERT INTO workflows (client_id, result, built_at, built_by, rules_n) VALUES (?,?,?,?,?)
    ON CONFLICT(client_id) DO UPDATE SET result=excluded.result, built_at=excluded.built_at, built_by=excluded.built_by, rules_n=excluded.rules_n`)
    .run(id, JSON.stringify(result), now(), user, rulesN);
}

/* ---------- relations between prospects ---------- */
const relRow = (r) => ({
  id: r.id, a: r.a, b: r.b, aName: r.a_name, bName: r.b_name, type: r.type, label: r.label, detail: r.detail,
  evidence: J(r.evidence, []), basis: r.basis, confidence: r.confidence, status: r.status,
  foundAt: r.found_at, foundBy: r.found_by, reviewedAt: r.reviewed_at, reviewedBy: r.reviewed_by,
});
const REL_SQL = `SELECT r.*, ca.name AS a_name, cb.name AS b_name FROM relations r
  JOIN clients ca ON ca.id = r.a JOIN clients cb ON cb.id = r.b`;
export function listRelations({ clientId, withDismissed = false } = {}) {
  const where = [clientId ? '(r.a = ? OR r.b = ?)' : '', withDismissed ? '' : "r.status != 'dismissed'"].filter(Boolean);
  return db.prepare(`${REL_SQL} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY r.found_at DESC, r.id DESC`)
    .all(...(clientId ? [clientId, clientId] : [])).map(relRow);
}
// Every prospect with the research a relations check reads: company details,
// facts the team has not rejected, current vendors and named leaders.
export function relationProfiles() {
  const rows = db.prepare('SELECT c.id, c.name, c.website, d.result, d.review FROM clients c LEFT JOIN due_diligence d ON d.client_id = c.id ORDER BY c.created_at').all();
  return rows.map((r) => {
    const res = J(r.result), rv = J(r.review, {}), ok = (id) => !id || rv[id] !== 'no';
    return {
      id: r.id, name: r.name, website: r.website, researched: !!res,
      company: (res && res.company) || null, industryKey: (res && res.industryKey) || null,
      facts: ((res && res.facts) || []).filter((f) => ok(f.id)),
      vendors: ((res && res.vendors) || []).filter((v) => ok(v.factId)),
      people: ((res && res.people) || []).filter((p) => ok(p.factId)),
    };
  });
}
// Saves newly found links, skipping any pair already linked with the same type
// (whatever its status, so a dismissed link stays dismissed).
export function addRelations(links, user) {
  const seen = db.prepare('SELECT 1 FROM relations WHERE type = ? AND ((a = ? AND b = ?) OR (a = ? AND b = ?))');
  const ins = db.prepare(`INSERT INTO relations (a, b, type, label, detail, evidence, basis, confidence, status, found_at, found_by)
    VALUES (?,?,?,?,?,?,?,?,'suggested',?,?)`);
  let added = 0, known = 0;
  db.exec('BEGIN');
  try {
    for (const l of links) {
      if (seen.get(l.type, l.a, l.b, l.b, l.a)) { known++; continue; }
      ins.run(l.a, l.b, l.type, l.label, l.detail || '', JSON.stringify(l.evidence || []), l.basis, l.confidence, now(), user);
      added++;
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return { added, known };
}
export function saveRelationCheck(clientId, { user, compared, found, known }) {
  db.prepare(`INSERT INTO relation_checks (client_id, checked_at, checked_by, compared, found, known) VALUES (?,?,?,?,?,?)
    ON CONFLICT(client_id) DO UPDATE SET checked_at=excluded.checked_at, checked_by=excluded.checked_by, compared=excluded.compared, found=excluded.found, known=excluded.known`)
    .run(clientId, now(), user, compared, found, known);
}
export function setRelationStatus(id, status, user) {
  return db.prepare('UPDATE relations SET status = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?').run(status, now(), user, id).changes > 0;
}
// Everything the relationship graph draws: every prospect, and every link not dismissed.
export function relationGraph() {
  const nodes = db.prepare(`SELECT c.id, c.name, c.website, d.result, d.ran_at, k.checked_at FROM clients c
    LEFT JOIN due_diligence d ON d.client_id = c.id LEFT JOIN relation_checks k ON k.client_id = c.id ORDER BY c.created_at`).all()
    .map((r) => { const res = J(r.result); return { id: r.id, name: r.name, website: r.website, industryKey: (res && res.industryKey) || null, researchedAt: r.ran_at, checkedAt: r.checked_at }; });
  return { nodes, links: listRelations() };
}

/* ---------- live calls ---------- */
const callRow = (r) => r && ({
  id: r.id, clientId: r.client_id, startedAt: r.started_at, startedBy: r.started_by, endedAt: r.ended_at, mode: r.mode, language: r.language,
  transcript: J(r.transcript, []), tips: J(r.tips, []), scorecard: J(r.scorecard), heard: J(r.heard, []), summary: J(r.summary),
});
export function createCall({ clientId, user, mode, language }) {
  const id = 'k' + crypto.randomBytes(6).toString('hex');
  db.prepare('INSERT INTO calls (id, client_id, started_at, started_by, mode, language) VALUES (?,?,?,?,?,?)').run(id, clientId, now(), user, mode, language);
  return id;
}
export const getCall = (id) => callRow(db.prepare('SELECT * FROM calls WHERE id = ?').get(id));
export function listCalls(clientId) {
  return db.prepare('SELECT * FROM calls WHERE client_id = ? ORDER BY started_at DESC LIMIT 20').all(clientId).map(callRow);
}
// Adds a transcribed line, kept in time order (the two sides arrive separately).
export function addLine(id, line) {
  db.exec('BEGIN');
  try {
    const r = db.prepare('SELECT transcript FROM calls WHERE id = ?').get(id);
    if (!r) { db.exec('ROLLBACK'); return null; }
    const T = J(r.transcript, []); T.push(line); T.sort((a, b) => a.t - b.t);
    db.prepare('UPDATE calls SET transcript = ? WHERE id = ?').run(JSON.stringify(T), id);
    db.exec('COMMIT');
    return T;
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export function saveCoach(id, { tips, scorecard, heard }) {
  const c = getCall(id); if (!c) return;
  db.prepare('UPDATE calls SET tips = ?, scorecard = ?, heard = ? WHERE id = ?')
    .run(JSON.stringify([...(tips || []), ...c.tips].slice(0, 60)), JSON.stringify(scorecard || c.scorecard), JSON.stringify(heard || c.heard), id);
}
export function endCall(id, summary) {
  db.prepare('UPDATE calls SET ended_at = COALESCE(ended_at, ?), summary = COALESCE(?, summary) WHERE id = ?').run(now(), summary ? JSON.stringify(summary) : null, id);
}

/* ---------- facts edited or added by hand ---------- */
// A rep can correct a researched fact or add one (from a call, say). Either way
// the fact is marked as such, and its quote check no longer applies. A fact can
// also stand as the headcount, sites, fleet or revenue figure the pricing uses.
export const FIGURES = { employees: 'Headcount', locations: 'Sites', fleetVehicles: 'Fleet vehicles', revenueUSD: 'Revenue (USD)' };
const FIELDS = ['topic', 'label', 'value', 'source_url', 'source_title', 'quote', 'as_of'];
function ddRow(id, user) {
  let d = db.prepare('SELECT * FROM due_diligence WHERE client_id = ?').get(id);
  if (!d) { // no research yet: start an empty one to hold the facts
    const c = db.prepare('SELECT name, website FROM clients WHERE id = ?').get(id);
    const result = { company: { name: c.name, website: c.website, hq: '', description: '' }, industryKey: null, facts: [], signals: {}, vendors: [], people: [], gaps: [], byHand: true };
    db.prepare("INSERT INTO due_diligence (client_id, result, sources, verification, review, ran_at, ran_by) VALUES (?,?,'[]','{}','{}',?,?)").run(id, JSON.stringify(result), now(), user);
    d = db.prepare('SELECT * FROM due_diligence WHERE client_id = ?').get(id);
  }
  return { result: J(d.result), verification: J(d.verification, {}) };
}
function putFigure(res, factId, figure, number) {
  for (const k of Object.keys(FIGURES)) {
    if (k === figure) res[k] = { number, factId };
    else if (res[k] && res[k].factId === factId && figure !== undefined) res[k] = { number: null, factId: null };
  }
}
function saveFacts(id, { result, verification }) {
  db.prepare('UPDATE due_diligence SET result = ?, verification = ? WHERE client_id = ?').run(JSON.stringify(result), JSON.stringify(verification), id);
}
const cleanFact = (f) => {
  const o = {};
  for (const k of FIELDS) if (k in f) o[k] = String(f[k] ?? '').slice(0, k === 'quote' || k === 'value' ? 600 : 300).trim() || (k === 'as_of' ? null : '');
  if ('number' in f) { const n = Number(String(f.number ?? '').replace(/[^\d.-]/g, '')); o.number = f.number === '' || f.number == null || !Number.isFinite(n) ? null : n; }
  return o;
};
export function editFact(id, fid, patch, user) {
  const D = ddRow(id, user), f = (D.result.facts || []).find((x) => x.id === fid);
  if (!f) return false;
  Object.assign(f, cleanFact(patch), { edited: { by: user, at: now() } });
  if (!f.manual) D.verification[fid] = { status: 'edited', detail: 'Edited by ' + user };
  if ('figure' in patch) putFigure(D.result, fid, patch.figure || null, f.number);
  else for (const k of Object.keys(FIGURES)) if (D.result[k] && D.result[k].factId === fid) D.result[k].number = f.number;
  saveFacts(id, D);
  return true;
}
export function addFact(id, fact, user) {
  const D = ddRow(id, user), F = (D.result.facts = D.result.facts || []);
  const n = Math.max(0, ...F.map((x) => (/^m(\d+)$/.exec(x.id) || [])[1] || 0).map(Number)) + 1;
  const f = { id: 'm' + n, topic: 'other', label: '', value: '', number: null, source_url: '', source_title: '', quote: '', as_of: null, confidence: 'medium', ...cleanFact(fact), manual: true, added: { by: user, at: now() } };
  if (!f.label || !f.value) return null;
  F.push(f);
  D.verification[f.id] = { status: 'manual', detail: 'Added by ' + user };
  if (fact.figure) putFigure(D.result, f.id, fact.figure, f.number);
  saveFacts(id, D);
  return f.id;
}
export function deleteFact(id, fid) {
  const d = db.prepare('SELECT result, verification FROM due_diligence WHERE client_id = ?').get(id);
  if (!d) return false;
  const D = { result: J(d.result), verification: J(d.verification, {}) }, f = (D.result.facts || []).find((x) => x.id === fid);
  if (!f || !f.manual) return false;
  D.result.facts = D.result.facts.filter((x) => x.id !== fid);
  delete D.verification[fid];
  putFigure(D.result, fid, null, null);
  saveFacts(id, D);
  return true;
}

backfillResearch();
backfillWebsites();
