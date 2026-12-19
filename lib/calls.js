// Live calls: audio chunks in, transcript lines out, and a Claude coach that
// suggests tips and scores the prospect while the call runs.
import express from 'express';
import * as store from './db.js';
import { transcribe, ensureWhisper, whisperStatus } from './whisper.js';
import { coachCall, summarizeCall, callKnowledge } from './claude.js';
import { calc } from '../public/shared.js';

// Coach again once this many new words have come in and this long has passed.
const COACH_WORDS = 20, COACH_GAP = 20000;
const live = new Map(); // call id -> { coaching, lastAt, lastWords }

function context(callId) {
  const call = store.getCall(callId); if (!call) return null;
  const data = store.getClient(call.clientId); if (!data) return null;
  const v = store.activeVersion(call.clientId);
  const K = calc(v.rules, data.dd);
  return { call, data, rules: v.rules, K, kb: callKnowledge(K), wf: data.wf && data.wf.result };
}
const words = (T) => T.reduce((n, l) => n + l.text.split(/\s+/).length, 0);

export function callRoutes({ metered, need }) {
  const r = express.Router();

  r.get('/whisper', (req, res) => res.json(whisperStatus()));

  r.post('/clients/:id/calls', (req, res) => {
    const data = need(req, res); if (!data) return;
    const st = whisperStatus();
    if (!st.installed) return res.status(400).json({ error: 'Whisper is not installed on this computer, so calls cannot be transcribed. See the README.' });
    const mode = req.body.mode === 'phone' ? 'phone' : 'browser';
    const language = ['fr', 'en'].includes(req.body.language) ? req.body.language : 'auto';
    const id = store.createCall({ clientId: data.client.id, user: req.user.name, mode, language });
    live.set(id, { coaching: false, lastAt: 0, lastWords: 0 });
    ensureWhisper().catch(() => {}); // load the model while the browser sets up its microphone
    res.json({ id });
  });

  r.get('/calls/:cid', (req, res) => {
    const c = store.getCall(req.params.cid); if (!c) return res.status(404).json({ error: 'No such call.' });
    res.json({ ...c, coaching: !!(live.get(c.id) || {}).coaching, whisper: whisperStatus() });
  });

  // One chunk of audio from one side: 16 kHz mono WAV. t = ms from the call's start.
  r.post('/calls/:cid/audio', express.raw({ type: 'audio/wav', limit: '6mb' }), async (req, res, next) => {
    try {
      const call = store.getCall(req.params.cid);
      if (!call) return res.status(404).json({ error: 'No such call.' });
      if (call.endedAt) return res.status(409).json({ error: 'This call has ended.' });
      if (!Buffer.isBuffer(req.body) || req.body.length < 2000) return res.json({ text: '' });
      const who = ['rep', 'prospect', 'room'].includes(req.query.who) ? req.query.who : 'room';
      const t = Math.max(0, Number(req.query.t) || 0);
      const data = store.getClient(call.clientId);
      const res0 = data.dd && data.dd.result;
      const names = [data.client.name, ...((res0 && res0.vendors) || []).map((v) => v.vendor), ...((res0 && res0.people) || []).map((p) => p.name)];
      const prompt = `Sales call between Rampart Purchasing and ${data.client.name}. Names: ${[...new Set(names)].join(', ')}.`;
      const text = await transcribe(req.body, { language: call.language, prompt });
      if (!text) return res.json({ text: '' });
      const T = store.addLine(call.id, { t, who, text });
      res.json({ text });
      maybeCoach(call.id, T, req);
    } catch (e) { next(e); }
  });

  r.post('/calls/:cid/end', async (req, res, next) => {
    try {
      const ctx = context(req.params.cid);
      if (!ctx) return res.status(404).json({ error: 'No such call.' });
      store.endCall(ctx.call.id, null);
      const s = live.get(ctx.call.id); if (s && s.timer) clearTimeout(s.timer);
      live.delete(ctx.call.id);
      if (!ctx.call.transcript.length) return res.json(store.getCall(ctx.call.id));
      const summary = await metered({ kind: 'call-summary', req, clientId: ctx.data.client.id, clientName: ctx.data.client.name }, (usage) =>
        summarizeCall({ client: ctx.data.client, rules: ctx.rules, dd: ctx.data.dd, K: ctx.K, wf: ctx.wf, kb: ctx.kb, call: ctx.call, model: store.getSettings().writingModel, usage }));
      store.endCall(ctx.call.id, summary);
      res.json(store.getCall(ctx.call.id));
    } catch (e) { next(e); }
  });

  // Runs the coach in the background when enough has been said since last time.
  function maybeCoach(callId, T, req) {
    let s = live.get(callId);
    if (!s) live.set(callId, (s = { coaching: false, lastAt: 0, lastWords: 0 })); // after a restart
    if (s.coaching || !T) return;
    const n = words(T);
    if (n - s.lastWords < COACH_WORDS) return;
    // Too soon since the last run: come back when the gap is over, so the last
    // thing said before a pause is still coached.
    const wait = COACH_GAP - (Date.now() - s.lastAt);
    if (wait > 0) {
      if (!s.timer) s.timer = setTimeout(() => { s.timer = null; const c = store.getCall(callId); if (c && !c.endedAt) maybeCoach(callId, c.transcript, req); }, wait + 50);
      return;
    }
    s.coaching = true; s.lastAt = Date.now(); s.lastWords = n;
    const ctx = context(callId);
    metered({ kind: 'call-coach', req, clientId: ctx.data.client.id, clientName: ctx.data.client.name }, (usage) =>
      coachCall({ client: ctx.data.client, rules: ctx.rules, dd: ctx.data.dd, K: ctx.K, wf: ctx.wf, kb: ctx.kb, call: ctx.call, model: store.getSettings().writingModel, usage }))
      .then((out) => {
        const at = Date.now();
        store.saveCoach(callId, { tips: out.tips.map((t) => ({ ...t, at })), scorecard: out.scorecard, heard: [...out.heard.map((h) => ({ ...h, at })), ...ctx.call.heard] });
      })
      .catch((e) => console.error('[coach]', e.message))
      .finally(() => { s.coaching = false; });
  }

  return r;
}
