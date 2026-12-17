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
  return {
    client: { id: c.id, name: c.name, website: c.website, createdAt: c.created_at, createdBy: c.created_by, activeN: c.active_n, apiCost },
    versions,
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
export function saveDD(id, { result, sources, verification, user, usage }) {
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

backfillResearch();
