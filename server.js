import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as store from './lib/db.js';
import { runDueDiligence, buildWorkflow, draftRuleChange, findRelations, availableModelIds } from './lib/claude.js';
import { MODELS, LIMITS, SEARCH_FEE, findModel } from './lib/models.js';
import { verifyFacts } from './lib/verify.js';
import { loadKnowledge, saveSection, addSection } from './lib/knowledge.js';
import { callRoutes } from './lib/calls.js';
import { startJob, view, getJob, clientJobs, cancelJob } from './lib/jobs.js';
import { authEnabled, currentUser, login, logout, requireUser, requireAdmin } from './lib/auth.js';
import { applyOps, validRules, calc } from './public/shared.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);
app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(here, 'public'), { extensions: ['html'] }));

const api = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const need = (req, res) => { const c = store.getClient(req.params.id); if (!c) res.status(404).json({ error: 'No such prospect.' }); return c; };

api.get('/me', (req, res) => res.json({ user: currentUser(req), authEnabled }));
api.post('/login', login);
api.post('/logout', logout);
api.use(requireUser);

// Prospects
api.get('/clients', (req, res) => res.json(store.listClients()));
api.post('/clients', (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 120);
  const website = String(req.body.website || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').slice(0, 200);
  if (!name) return res.status(400).json({ error: 'Give the company a name.' });
  res.json({ id: store.createClient({ name, website, user: req.user.name }) });
});
api.get('/clients/:id', (req, res) => { const c = need(req, res); if (c) res.json({ ...c, jobs: clientJobs(req.params.id).map(view), calls: store.listCalls(req.params.id) }); });
api.delete('/clients/:id', (req, res) => { if (need(req, res)) { store.deleteClient(req.params.id); res.json({ ok: true }); } });

// Runs one Claude call and records what it used in the API cost log, whether it
// succeeds, fails or is stopped. Calls that used nothing (for example a rejected
// API key) are not logged.
async function metered({ kind, req, clientId, clientName, signal }, fn) {
  const usage = {};
  let status = 'error';
  try { const out = await fn(usage); status = 'done'; return out; }
  catch (e) { if (signal && signal.aborted) status = 'stopped'; throw e; }
  finally {
    if (usage.input_tokens || usage.output_tokens || usage.web_search_requests) {
      try { store.logCall({ kind, user: req.user.name, clientId, clientName, status, usage }); }
      catch (e) { console.error('[costs] could not log a call:', e.message); }
    }
  }
}

// Live calls: audio chunks, transcript, coach tips and scorecard (lib/calls.js)
api.use(callRoutes({ metered, need }));

// Due diligence
api.post('/clients/:id/dd', (req, res) => {
  const data = need(req, res); if (!data) return;
  const { client } = data;
  const S = store.getSettings();
  const job = startJob({
    kind: 'dd', clientId: client.id, user: req.user.name,
    run: async ({ signal, progress }) => {
      progress(`Starting research on ${client.name} (up to ${S.maxSearches} searches and ${S.maxFetches} page fetches)`);
      const out = await metered({ kind: 'research', req, clientId: client.id, clientName: client.name, signal }, (usage) =>
        runDueDiligence({ name: client.name, website: client.website, model: S.researchModel, maxSearches: S.maxSearches, maxFetches: S.maxFetches, signal, progress, usage }));
      progress(`Found ${out.result.facts.length} facts. Checking each source page…`);
      const verification = await verifyFacts(out.result.facts, out.sources);
      if (signal.aborted) throw new Error('Stopped.');
      store.saveDD(client.id, { result: out.result, sources: out.sources, verification, user: req.user.name, usage: { ...out.usage, model: out.model } });
      progress('Done.');
    },
  });
  res.json(view(job));
});
// Facts edited or added by hand
api.put('/clients/:id/facts/:fid', (req, res) => {
  if (!need(req, res)) return;
  const b = req.body || {};
  if ('figure' in b && b.figure && !store.FIGURES[b.figure]) return res.status(400).json({ error: 'Unknown figure.' });
  if (!store.editFact(req.params.id, req.params.fid, b, req.user.name)) return res.status(404).json({ error: 'No such fact.' });
  res.json({ ok: true });
});
api.post('/clients/:id/facts', (req, res) => {
  if (!need(req, res)) return;
  const b = req.body || {};
  if (b.figure && !store.FIGURES[b.figure]) return res.status(400).json({ error: 'Unknown figure.' });
  const fid = store.addFact(req.params.id, b, req.user.name);
  if (!fid) return res.status(400).json({ error: 'A fact needs a label and a value.' });
  res.json({ id: fid });
});
api.delete('/clients/:id/facts/:fid', (req, res) => {
  if (!need(req, res)) return;
  if (!store.deleteFact(req.params.id, req.params.fid)) return res.status(400).json({ error: 'Only facts added by hand can be deleted. Reject a researched fact instead.' });
  res.json({ ok: true });
});
api.post('/clients/:id/review', (req, res) => {
  if (!need(req, res)) return;
  const { factId, value } = req.body || {};
  if (!store.setReview(req.params.id, String(factId), value === 'ok' || value === 'no' ? value : null)) return res.status(400).json({ error: 'Run due diligence first.' });
  res.json({ ok: true });
});

// Integration workflow
api.post('/clients/:id/workflow', (req, res) => {
  const data = need(req, res); if (!data) return;
  const v = store.activeVersion(req.params.id);
  const job = startJob({
    kind: 'wf', clientId: req.params.id, user: req.user.name,
    run: async ({ signal, progress }) => {
      progress('Planning the approach and the integration, using the Rampart knowledge base…');
      const K = calc(v.rules, data.dd);
      const result = await metered({ kind: 'workflow', req, clientId: data.client.id, clientName: data.client.name, signal }, (usage) =>
        buildWorkflow({ client: data.client, rules: v.rules, dd: data.dd, K, model: store.getSettings().writingModel, signal, usage }));
      store.saveWF(req.params.id, { result, user: req.user.name, rulesN: v.n });
      progress('Done.');
    },
  });
  res.json(view(job));
});

// Client rules: draft a change from an instruction, save versions, switch versions
api.post('/clients/:id/rules/draft', wrap(async (req, res) => {
  const data = need(req, res); if (!data) return;
  const instruction = String(req.body.instruction || '').trim().slice(0, 4000);
  if (!instruction) return res.status(400).json({ error: 'Write an instruction first.' });
  const v = store.activeVersion(req.params.id);
  const d = await metered({ kind: 'rules', req, clientId: data.client.id, clientName: data.client.name }, (usage) =>
    draftRuleChange({ rules: v.rules, instruction, who: data.client.name, model: store.getSettings().writingModel, usage }));
  const { next, diff, errs } = applyOps(v.rules, d.ops);
  res.json({ baseN: v.n, instruction, summary: d.summary, questions: d.questions, diff, errs, next });
}));
api.post('/clients/:id/rules', (req, res) => {
  if (!need(req, res)) return;
  const { rules, instruction, summary, diff } = req.body || {};
  const bad = validRules(rules); if (bad) return res.status(400).json({ error: bad });
  const n = store.saveVersion(req.params.id, { rules, instruction: String(instruction || '').slice(0, 4000), summary: String(summary || '').slice(0, 1000), diff: Array.isArray(diff) ? diff.slice(0, 200) : [], user: req.user.name });
  res.json({ n });
});
api.post('/clients/:id/rules/use', (req, res) => {
  if (!need(req, res)) return;
  if (!store.useVersion(req.params.id, Number(req.body.n))) return res.status(400).json({ error: 'No such version.' });
  res.json({ ok: true });
});

// Team rulebook
api.get('/team-rulebook', (req, res) => res.json({ current: store.teamRulebook(), history: store.teamHistory() }));
api.post('/team-rulebook/draft', requireAdmin, wrap(async (req, res) => {
  const instruction = String(req.body.instruction || '').trim().slice(0, 4000);
  if (!instruction) return res.status(400).json({ error: 'Write an instruction first.' });
  const cur = store.teamRulebook();
  const d = await metered({ kind: 'team-rules', req, clientName: 'Team rulebook' }, (usage) =>
    draftRuleChange({ rules: cur.rules, instruction, who: 'any new client', model: store.getSettings().writingModel, usage }));
  const { next, diff, errs } = applyOps(cur.rules, d.ops);
  res.json({ baseN: cur.n, instruction, summary: d.summary, questions: d.questions, diff, errs, next });
}));
api.post('/team-rulebook', requireAdmin, (req, res) => {
  const { rules, instruction, summary, diff } = req.body || {};
  const bad = validRules(rules); if (bad) return res.status(400).json({ error: bad });
  res.json(store.saveTeamRulebook({ rules, instruction: String(instruction || '').slice(0, 4000), summary: String(summary || '').slice(0, 1000), diff, user: req.user.name }));
});

// Claude settings: models and research limits, shared by the whole team
api.get('/settings', wrap(async (req, res) => {
  const avail = await availableModelIds();
  res.json({
    settings: store.getSettings(), limits: LIMITS, searchFee: SEARCH_FEE, canEdit: req.user.role === 'admin',
    models: MODELS.map((m) => ({ ...m, available: avail ? avail.has(m.id) : null })),
  });
}));
api.post('/settings', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!findModel(b.researchModel) || !findModel(b.writingModel)) return res.status(400).json({ error: 'Pick each model from the list.' });
  const ms = Number(b.maxSearches), mf = Number(b.maxFetches), L = LIMITS;
  if (!Number.isInteger(ms) || ms < L.searches.min || ms > L.searches.max) return res.status(400).json({ error: `Web searches per run must be a whole number from ${L.searches.min} to ${L.searches.max}.` });
  if (!Number.isInteger(mf) || mf < L.fetches.min || mf > L.fetches.max) return res.status(400).json({ error: `Page fetches per run must be a whole number from ${L.fetches.min} to ${L.fetches.max}.` });
  res.json(store.saveSettings({ researchModel: b.researchModel, writingModel: b.writingModel, maxSearches: ms, maxFetches: mf }, req.user.name));
});

// Relations between prospects. Never looked for automatically: a rep asks for a
// check on one prospect, which compares it with every other prospect in the database.
const checking = new Set();
api.post('/clients/:id/relations/check', wrap(async (req, res) => {
  const data = need(req, res); if (!data) return;
  const profiles = store.relationProfiles();
  const target = profiles.find((p) => p.id === req.params.id), others = profiles.filter((p) => p.id !== req.params.id);
  if (!others.length) return res.status(400).json({ error: 'Add another prospect first: there is nothing to compare with yet.' });
  if (checking.has(target.id)) return res.status(409).json({ error: 'A check on this prospect is already running.' });
  checking.add(target.id);
  try {
    const out = await metered({ kind: 'relations', req, clientId: target.id, clientName: target.name }, (usage) =>
      findRelations({ target, others, model: store.getSettings().writingModel, usage }));
    const { added, known } = store.addRelations(out.links, req.user.name);
    store.saveRelationCheck(target.id, { user: req.user.name, compared: others.length, found: added, known });
    res.json({ compared: others.length, found: out.links.length, added, known, notes: out.notes });
  } finally { checking.delete(target.id); }
}));
api.get('/relations', (req, res) => res.json(store.relationGraph()));
api.post('/relations/:rid', (req, res) => {
  const status = String((req.body || {}).status || '');
  if (!['suggested', 'confirmed', 'dismissed'].includes(status)) return res.status(400).json({ error: 'Unknown status.' });
  if (!store.setRelationStatus(Number(req.params.rid), status, req.user.name)) return res.status(404).json({ error: 'No such link.' });
  res.json({ ok: true });
});

// Rampart knowledge base: the file Claude uses as its source on Rampart when it
// plans how to approach a prospect. Read again whenever the file changes.
api.get('/knowledge', (req, res) => {
  const kb = loadKnowledge();
  if (!kb) return res.status(404).json({ error: 'The knowledge base file is missing (knowledge/rampart.md).' });
  res.json({ ...kb, canEdit: req.user.role === 'admin' });
});
// Editing the knowledge base changes what Claude tells every rep: admins only.
api.put('/knowledge/sections/:sid', requireAdmin, (req, res) => {
  const { title, body } = req.body || {};
  if (!String(body || '').trim()) return res.status(400).json({ error: 'A section needs some text.' });
  const kb = saveSection(req.params.sid, { title, body: String(body).slice(0, 60000) }, req.user.name);
  if (!kb) return res.status(404).json({ error: 'No such section.' });
  res.json({ ...kb, canEdit: true });
});
api.post('/knowledge/sections', requireAdmin, (req, res) => {
  const { title, body } = req.body || {};
  if (!String(title || '').trim() || !String(body || '').trim()) return res.status(400).json({ error: 'Give the section a title and some text.' });
  const out = addSection({ title, body: String(body).slice(0, 60000) }, req.user.name);
  res.json({ id: out.id, ...out.kb, canEdit: true });
});

// API cost log: every Claude call with its approximate cost, newest first
api.get('/costs', (req, res) => res.json(store.costs()));

// Jobs
api.get('/jobs/:id', (req, res) => { const j = getJob(req.params.id); if (!j) return res.status(404).json({ error: 'Job not found.' }); res.json(view(j)); });
api.post('/jobs/:id/cancel', (req, res) => res.json(view(cancelJob(req.params.id)) || {}));

app.use('/api', api);
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status && err.status < 500 ? err.status : 500).json({ error: err.message || 'Server error.' });
});

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || (authEnabled ? '0.0.0.0' : '127.0.0.1');
app.listen(port, host, () => {
  console.log(`Rampart deal desk running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
  if (!authEnabled) console.log('APP_PASSWORD is not set: sign-in is off and the app only listens on this computer.');
});
