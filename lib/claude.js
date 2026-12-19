// All Claude API calls: due diligence (web search + web fetch), the
// integration workflow, and turning a rep's instruction into rule edits.
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { IND, INDN, SIGN, REL, FIT, full } from '../public/shared.js';
import { findModel, costOf } from './models.js';
import { knowledgeFor } from './knowledge.js';

const client = new Anthropic(); // reads ANTHROPIC_API_KEY (or an `ant auth login` profile)
// Server-side refusal fallback: if the model declines on policy grounds, the API
// retries on its default fallback model inside the same call. Sent only to models
// that accept it.
const FALLBACK = { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' };
// Request fields shared by every call. Adaptive thinking is sent explicitly because
// some older models in the list (Opus 4.8, Sonnet 4.6) do not think unless asked.
function base(model) {
  const m = findModel(model);
  return { model, thinking: { type: 'adaptive' }, ...(m && m.fallback ? FALLBACK : {}) };
}

// The models this API key can use, from the Models API. Cached for 10 minutes;
// null when the list cannot be read.
let modelCache = { at: 0, ids: null };
export async function availableModelIds() {
  if (modelCache.ids && Date.now() - modelCache.at < 10 * 60e3) return modelCache.ids;
  try {
    const ids = new Set();
    for await (const m of client.models.list({ limit: 100 })) ids.add(m.id);
    modelCache = { at: Date.now(), ids };
    return ids;
  } catch (e) {
    console.error('[models] could not list models:', e.message);
    return null;
  }
}

export class ClaudeError extends Error {}

function refusalCheck(msg) {
  if (msg.stop_reason === 'refusal') {
    const cat = msg.stop_details && msg.stop_details.category;
    throw new ClaudeError('Claude declined this request' + (cat ? ' (' + cat + ')' : '') + '.');
  }
}
function friendly(e) {
  if (e instanceof ClaudeError) return e;
  if (e instanceof Anthropic.APIUserAbortError) return new ClaudeError('Stopped.');
  if (e instanceof Anthropic.AuthenticationError) return new ClaudeError('The server has no valid Anthropic credentials. Check ANTHROPIC_API_KEY.');
  if (e instanceof Anthropic.RateLimitError) return new ClaudeError('Anthropic rate limit reached. Try again in a minute.');
  if (e instanceof Anthropic.BadRequestError) return new ClaudeError('The request was rejected: ' + e.message);
  if (e instanceof Anthropic.APIError) return new ClaudeError('Anthropic API error ' + (e.status || '') + '. Try again.');
  if (e instanceof Anthropic.APIConnectionError) return new ClaudeError('Could not reach the Anthropic API.');
  return e;
}

function parseJ(t) {
  if (!t) return null;
  try { return JSON.parse(t); } catch {}
  const f = t.match(/```(?:json)?\s*([\s\S]*?)```/); if (f) { try { return JSON.parse(f[1]); } catch {} }
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch {} }
  return null;
}

/* ---------- due diligence ---------- */
function ddPrompt(name, web, maxSearches, maxFetches) {
  const budget = maxFetches > 0
    ? `You can run at most ${maxSearches} web searches and fetch at most ${maxFetches} pages in total. Spend them on the facts that matter most.`
    : `You can run at most ${maxSearches} web searches in total and cannot fetch pages, so quote from the search results. Spend the searches on the facts that matter most.`;
  return `You are doing pre-sales due diligence for Rampart Purchasing, a free group purchasing organization for North American businesses. Its categories are small parcels, propane, uniform rental, paint, car parts, office supplies, packaging and MRO supplies.

Company: ${name}
Website: ${web || 'unknown'}

Research budget: ${budget}

Search the web and collect facts about this company that a salesperson could check. Use sources such as the company's own website, annual reports and filings, press releases, reputable news, government registries (for example the FMCSA/SAFER record for fleet size, or state business registries), job postings and the company's LinkedIn page. Fetch the most important pages so you can quote them exactly. Make sure you have the right company: if several share the name, use the website to decide, and say so in gaps.

Strict rules:
- Every fact needs source_url, a page you actually found or fetched in this research, and quote, a verbatim extract (at most 30 words) copied exactly from that page that supports it. The quote will be checked automatically against the live page, so do not paraphrase it.
- In facts and in employees, locations, fleetVehicles and revenueUSD, never estimate, round up or invent a number. If you cannot find something, leave it null and list it in gaps. (spendEstimates, below, is different.)
- as_of is the date of the source if visible (YYYY-MM or YYYY-MM-DD), else null.
- confidence: "high" for the company itself, filings or government records; "medium" for reputable news or trade press; "low" for directories and data aggregators.
- Signals are present only when a fact supports them; point factId at that fact.
- people: only leaders named on the company's own site, filings or press releases, ideally finance, procurement, operations or the CEO.
- industryKey: the closest industry from this list: ${IND.map(([k, n]) => `${k} (${n})`).join(', ')}. Use other only if none fits.
- locations: the number of physical sites the company operates (stores, offices, plants, warehouses, branches), in North America if the source separates it. fleetVehicles: the number of vehicles it operates (trucks, tractors, vans, service cars), for example the FMCSA "power units" figure. Both feed the cost model, so look for them.

The cost model estimates each category's spend from a formula. spendEstimates is your own independent, order-of-magnitude estimate of this company's annual spend in each category, in USD, used only to flag where the formula looks wrong. Companies almost never publish this spend, so do not wait for a disclosed figure: work it out from what you found about how the company operates (how many sites and what kind, fleet, workforce mix and roles, revenue, what it ships and how), and say how in basis, in one sentence, with the fact ids it rests on. A rough figure within a factor of two or three is useful; a blank is not. Use 0 when the category plainly does not apply to this company (for example car parts for a company that runs no vehicles), and null only when you found nothing at all about the company. This is the only place you may estimate: every fact must still be found, never estimated.

When you are done researching, reply with only one JSON object, no other text, in this shape:
{"company":{"name":"","website":"","hq":"","description":"one sentence"},
"industryKey":"one key from the list above",
"facts":[{"id":"f1","topic":"employees|locations|revenue|fleet|shipping|facilities|workforce|vendors|ownership|news|leadership|other","label":"","value":"","number":null,"source_url":"","source_title":"","quote":"","as_of":null,"confidence":"high"}],
"employees":{"number":null,"factId":null},
"locations":{"number":null,"factId":null},
"fleetVehicles":{"number":null,"factId":null},
"revenueUSD":{"number":null,"factId":null},
"spendEstimates":{${['parcels', 'propane', 'uniforms', 'paint', 'carparts', 'office', 'packaging', 'mro'].map((k) => `"${k}":{"usd":null,"basis":"","factIds":[]}`).join(',')}},
"signals":{"ships":{"present":false,"factId":null},"fleet":{"present":false,"factId":null},"forklifts":{"present":false,"factId":null},"uniforms":{"present":false,"factId":null},"expanding":{"present":false,"factId":null},"pe":{"present":false,"factId":null},"newleader":{"present":false,"factId":null},"gpo":{"present":false,"factId":null}},
"vendors":[{"category":"parcels|propane|uniforms|paint|carparts|office|packaging|mro|other","vendor":"","factId":"f1"}],
"people":[{"name":"","title":"","factId":"f1"}],
"gaps":["what you could not verify"]}`;
}

// Adds one response's usage to a running total. model is the model that answered,
// which can differ from the one asked for if a refusal fallback ran.
// Each response is priced on its own as it arrives (Haiku 5.5's price depends on
// each request's size), and acc.cost keeps the running total. acc.cost becomes
// null if any response came from a model with no known price.
export function addUsage(acc, msg) {
  const u = (msg && msg.usage) || {}, st = u.server_tool_use || {};
  const one = {
    input_tokens: u.input_tokens || 0, output_tokens: u.output_tokens || 0,
    cache_read_input_tokens: u.cache_read_input_tokens || 0, cache_creation_input_tokens: u.cache_creation_input_tokens || 0,
    web_search_requests: st.web_search_requests || 0, web_fetch_requests: st.web_fetch_requests || 0,
  };
  for (const k of Object.keys(one)) acc[k] = (acc[k] || 0) + one[k];
  const model = (msg && msg.model) || acc.model;
  if (model) acc.model = model;
  const c = costOf(model, one);
  acc.cost = c == null || acc.cost === null ? null : (acc.cost || 0) + c;
  return acc;
}

// usage: an object owned by the caller, filled in as the run goes, so a run
// that fails or is stopped still reports what it used.
export async function runDueDiligence({ name, website, model, maxSearches, maxFetches, signal, progress, usage = {} }) {
  const messages = [{ role: 'user', content: ddPrompt(name, website, maxSearches, maxFetches) }];
  const sources = new Map();
  Object.assign(usage, { input_tokens: 0, output_tokens: 0, web_search_requests: 0, web_fetch_requests: 0, max_searches: maxSearches, max_fetches: maxFetches, model });
  let container, final;
  try {
    for (let turn = 0; turn < 8; turn++) {
      // max_uses limits one request. A long run pauses and continues in new requests,
      // so the caps are kept across the whole run here: each request gets only what
      // is left, and once a budget is used up, tools are switched off so Claude
      // writes up what it has.
      const leftS = maxSearches - usage.web_search_requests, leftF = maxFetches - usage.web_fetch_requests;
      const spent = leftS <= 0 || (maxFetches > 0 && leftF <= 0);
      const tools = [{ type: 'web_search_20260318', name: 'web_search', max_uses: Math.max(1, leftS) }];
      if (maxFetches > 0) tools.push({ type: 'web_fetch_20260318', name: 'web_fetch', max_uses: Math.max(1, leftF) });
      if (spent) progress('Research limit reached. Writing up the findings…');
      const stream = client.beta.messages.stream({
        ...base(model), max_tokens: 64000,
        output_config: { effort: 'high' },
        tools,
        ...(spent ? { tool_choice: { type: 'none' } } : {}),
        messages,
        ...(container ? { container } : {}),
      }, { signal });
      stream.on('contentBlock', (b) => {
        // Tool errors come back as result blocks holding an error_code, not as exceptions.
        const err = b && b.content && !Array.isArray(b.content) && b.content.error_code;
        if (err && /_tool_result$/.test(b.type)) progress(`Tool error (${b.type.replace(/_tool_result$/, '').replace(/_/g, ' ')}): ${err}`);
        if (b.type === 'server_tool_use' && b.name === 'web_search') progress('Searching: ' + String((b.input && b.input.query) || ''));
        else if (b.type === 'server_tool_use' && b.name === 'web_fetch') progress('Reading: ' + String((b.input && b.input.url) || ''));
        else if (b.type === 'text' && b.text.includes('{')) progress('Writing up the findings…');
      });
      const msg = await stream.finalMessage();
      for (const b of msg.content) {
        if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) {
          for (const r of b.content) if (r.url) sources.set(r.url, { url: r.url, title: r.title || '', via: 'search' });
        } else if (b.type === 'web_fetch_tool_result' && b.content && b.content.type === 'web_fetch_result') {
          sources.set(b.content.url, { url: b.content.url, title: (b.content.content && b.content.content.title) || '', via: 'fetch' });
        }
      }
      addUsage(usage, msg);
      if (msg.container && msg.container.id) container = msg.container.id;
      if (msg.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: msg.content }); progress('Continuing research…'); continue; }
      final = msg; break;
    }
  } catch (e) { throw friendly(e); }
  if (!final) throw new ClaudeError('The research did not finish. Try again.');
  refusalCheck(final);
  if (final.stop_reason === 'max_tokens') throw new ClaudeError('The findings were too long and got cut off. Try again.');
  // The JSON is in the text written after the last tool result.
  let lastTool = -1;
  final.content.forEach((b, i) => { if (/tool_(use|result)$/.test(b.type)) lastTool = i; });
  const text = final.content.slice(lastTool + 1).filter((b) => b.type === 'text').map((b) => b.text).join('');
  const j = parseJ(text) || parseJ(final.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
  if (!j || !Array.isArray(j.facts)) throw new ClaudeError('The findings could not be read as data. Try again.');
  j.facts = j.facts.slice(0, 60).map((f, i) => ({ ...f, id: String(f.id || 'f' + (i + 1)) }));
  return { result: j, sources: [...sources.values()].slice(0, 120), usage, model: final.model };
}

/* ---------- approach and integration workflow ---------- */
// Every claim in the approach carries sources: kb:<id> for a section of the
// Rampart knowledge base (lib/knowledge.js), or a research fact id such as f3.
const Sources = z.array(z.string());
const Workflow = z.object({
  approach: z.object({
    angle: z.string(),
    whyNow: z.string(),
    leadWith: z.array(z.object({ category: z.string().nullable(), why: z.string(), sources: Sources })),
    proofPoints: z.array(z.object({ point: z.string(), sources: Sources })),
    objections: z.array(z.object({ objection: z.string(), answer: z.string(), sources: Sources })),
    questions: z.array(z.string()),
    cautions: z.array(z.object({ text: z.string(), sources: Sources })),
  }),
  summary: z.string(),
  phases: z.array(z.object({
    name: z.string(), when: z.string(),
    steps: z.array(z.object({ title: z.string(), detail: z.string(), owner: z.enum(['Rampart', 'Client', 'Both']), clientRole: z.string(), category: z.string().nullable() })),
  })),
  stakeholders: z.array(z.object({ role: z.string(), name: z.string().nullable(), why: z.string(), sources: Sources })),
  risks: z.array(z.object({ risk: z.string(), mitigation: z.string(), sources: Sources })),
  firstEmail: z.string(),
});

// Used only if the knowledge base file is missing.
const BASIC_PROCESS = `Rampart's process:
1. A 15-minute intro call to map spend by category and vendor.
2. The client shares up to 12 months of spend data, or Rampart pulls it from vendor accounts.
3. Rampart matches every line like for like, down to unit price; the analysis usually comes back within 24 hours.
4. Rampart reviews the report with the client, line by line.
5. Onboarding: Rampart prepares the vendor forms. The client switches only where Rampart is lower and keeps what already wins. Savings usually start within 30 to 45 days.
6. Quarterly reviews of savings found, missed and new.
Membership is free (vendors pay Rampart an admin fee), with no minimum spend and no exclusivity with Rampart.`;

function wfSystem(kb) {
  return `You are a senior salesperson at Rampart Purchasing, a free group purchasing organization. You plan how to approach a prospect and how it would be brought onto Rampart.
${kb ? `The Rampart knowledge base below is your only source about Rampart: its process, terms, categories, member results, buyers, objections and voice. Do not state anything about Rampart that it does not support, and do not invent services, terms, vendors or results. Lines it marks as analysis are the sales team's own guidance.

<knowledge updated="${kb.updated || ''}">
${kb.text}
</knowledge>` : BASIC_PROCESS}`;
}

function wfPrompt(c, R, D, K, kb) {
  const res = (D && D.result) || {}, rv = (D && D.review) || {}, ok = (id) => !id || rv[id] !== 'no';
  const facts = (res.facts || []).filter((f) => ok(f.id)).slice(0, 30).map((f) => `- ${f.id}: ${f.label}: ${f.value}`).join('\n');
  const cats = K.rows.filter((r) => r.inc).map((r) => `- ${r.c.name} (key ${r.k}): annual spend ${full(r.spend)} (${r.basis}), savings ${r.c.savingsPct}% = ${full(r.sav)} a year, client effort ${r.hrs} hours, one-time cost ${full(r.one)}. Integration note: ${r.c.integration || 'none'}`).join('\n');
  const out = K.rows.filter((r) => r.excluded).map((r) => r.c.name).join(', ');
  const vend = (res.vendors || []).filter((v) => ok(v.factId)).map((v) => `- ${v.category}: ${v.vendor} (${v.factId || 'no fact'})`).join('\n') || 'none found';
  const ppl = (res.people || []).filter((p) => ok(p.factId)).map((p) => `- ${p.name}, ${p.title} (${p.factId || 'no fact'})`).join('\n') || 'none found';
  const sig = Object.entries((res.signals) || {}).filter(([k, s]) => s && s.present && ok(s.factId) && SIGN[k]).map(([k, s]) => `${SIGN[k]} (${s.factId || 'no fact'})`).join(', ');
  return `Prospect: ${c.name}${c.website ? ' (' + c.website + ')' : ''}
Industry: ${INDN[K.ind]}
Headcount used: ${K.emp ?? 'unknown'}. Sites: ${K.sites ?? 'unknown'}. Fleet vehicles: ${K.vehicles ?? 'unknown'}.
Buying signals: ${sig || 'none found'}
Research facts (id: label: value):
${facts || 'none yet'}
Known current vendors:
${vend}
Named leaders:
${ppl}
Categories in scope, from this client's savings rules:
${cats || 'none'}
Excluded by the rules: ${out || 'none'}
Rule notes:
${(R.notes || []).map((n) => '- ' + n).join('\n') || 'none'}

First work out how to approach ${c.name} (approach), then plan the workflow.

approach:
- angle: two or three sentences: the pitch for this company, built on what its research shows about how it buys and what the knowledge base says Rampart does best for companies like it.
- whyNow: why this is a good moment, from the facts (growth, new leader, new owner, contracts, expansion), or "No trigger found" if none.
- leadWith: the categories to open with, in order (category is the rules key, or null for something outside the rules such as car rental), each with why.
- proofPoints: two to four member results from the knowledge base that most resemble this prospect, said the way a salesperson would say them. Never name a member.
- objections: the three to five objections this prospect is most likely to raise, given its facts, each with the answer from the knowledge base.
- questions: five to eight discovery questions for the intro call, specific to this company.
- cautions: terms, coverage or fit issues to handle carefully with this prospect.

Then: write a concrete workflow. Put categories in order of savings and ease of switching. Give each step an owner and the client role responsible, using a named leader only where their title fits. Where something is unknown, make the step "confirm ...". category is the category key a step belongs to, or null. stakeholders: who to involve and why, using the knowledge base's buyer guidance. risks: contract, switching and coverage risks with mitigations. firstEmail: a plain-text email under 120 words proposing the 15-minute intro call, in Rampart's voice.

sources: every approach item, stakeholder and risk lists what it rests on: "kb:<section id>" for a knowledge base section${kb ? '' : ' (none available this time, so use only fact ids)'} and fact ids such as "f3" for research facts. Use only ids that appear above, and put them only in sources, never in the text. Use only the facts above about ${c.name}.`;
}

// Keeps only sources that exist: knowledge sections that were sent and facts in the research.
function cleanSources(W, kbIds, factIds) {
  const fix = (arr) => [...new Set((arr || []).map((s) => String(s).trim()).map((s) => {
    const id = s.replace(/^kb:/, '');
    if (kbIds.has(id)) return 'kb:' + id;
    return factIds.has(s) ? s : null;
  }).filter(Boolean))];
  const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'sources') o[k] = fix(v); else walk(v); }
  };
  walk(W);
  return W;
}

export async function buildWorkflow({ client: c, rules, dd, K, model, signal, usage = {} }) {
  usage.model = model;
  const kb = knowledgeFor({ categories: K.rows.filter((r) => r.inc).map((r) => r.k), industry: K.ind });
  try {
    const r = await client.beta.messages.parse({
      ...base(model), max_tokens: 20000,
      output_config: { effort: 'medium', format: betaZodOutputFormat(Workflow) },
      system: wfSystem(kb),
      messages: [{ role: 'user', content: wfPrompt(c, rules, dd, K, kb) }],
    }, { signal });
    addUsage(usage, r);
    refusalCheck(r);
    if (!r.parsed_output) throw new ClaudeError('The workflow could not be read as data. Try again.');
    const factIds = new Set(((dd && dd.result && dd.result.facts) || []).map((f) => f.id));
    const W = cleanSources(r.parsed_output, new Set(kb ? kb.ids : []), factIds);
    W.knowledge = kb ? { updated: kb.updated, sections: kb.ids } : null;
    return W;
  } catch (e) { throw friendly(e); }
}

/* ---------- rule edits from an instruction ---------- */
const Patch = z.object({
  summary: z.string(),
  ops: z.array(z.object({ op: z.enum(['set', 'remove', 'note']), path: z.string(), valueJson: z.string(), why: z.string() })),
  questions: z.array(z.string()),
});

function rulesPrompt(R, instr, who) {
  return `You maintain the savings rulebook used to estimate what ${who} would save by joining Rampart Purchasing, a free group purchasing organization. Turn the salesperson's instruction into edit operations on the rulebook. Change only what the instruction asks for. If part of it is ambiguous or cannot be represented, add a note operation or a question instead of guessing.

Rulebook (JSON):
${JSON.stringify(R)}

How the rulebook is used: for each category, annual spend is spendOverrides[category] (the client's actual annual spend in USD) if given. Otherwise it depends on the category's driver: "vehicles" = fleet vehicles x perVehicle; "sites" = number of sites x perSite; "employees" (or when the vehicle or site count is unknown) = headcount x spendPerEmployee[industry] x any signal multipliers. Savings = spend x savingsPct / 100 when include is true. Client investment = (baseOnboardingHours + onboardingHoursPerSite x (sites - 1) + hours of each included category) x hourlyRate + oneTimeCost of each included category. Scenario factors multiply total savings. headcountOverride, sitesOverride and vehiclesOverride replace the researched counts. industryOverride replaces the researched industry and must be one of: ${IND.map(([k, n]) => `${k} (${n})`).join(', ')}.

Operations:
- {"op":"set","path":...,"valueJson":...}: path is dot-separated keys, for example "categories.parcels.savingsPct", "categories.uniforms.include", "categories.propane.oneTimeCost", "categories.mro.spendPerEmployee.mfg", "categories.carparts.perVehicle", "categories.paint.perSite", "categories.mro.driver" ("employees", "vehicles" or "sites"), "spendOverrides.parcels", "headcountOverride", "sitesOverride", "vehiclesOverride", "industryOverride" (an industry key), "onboardingHoursPerSite", "hourlyRate", "scenarios.conservative". valueJson is the new value written as JSON: 20, true, null, "text", or for a new category at "categories.<newkey>" an object with name, include, savingsPct, hours, oneTimeCost, signals, spendPerEmployee and integration. savingsPct is a whole number (30 means 30%). To clear an actual spend figure, set it to null.
- {"op":"remove","path":...,"valueJson":"null"} removes a key.
- {"op":"note","path":"notes","valueJson":"\\"text to keep with the rules\\""} adds a note.
Give a short why for each operation, and a one-sentence summary of the whole change.

Instruction: """${instr}"""`;
}

export async function draftRuleChange({ rules, instruction, who, model, signal, usage = {} }) {
  usage.model = model;
  try {
    const r = await client.beta.messages.parse({
      ...base(model), max_tokens: 16000,
      output_config: { effort: 'medium', format: betaZodOutputFormat(Patch) },
      messages: [{ role: 'user', content: rulesPrompt(rules, instruction, who) }],
    }, { signal });
    addUsage(usage, r);
    refusalCheck(r);
    const p = r.parsed_output;
    if (!p) throw new ClaudeError('The draft could not be read as data. Try again.');
    const ops = p.ops.map((o) => { let value; try { value = JSON.parse(o.valueJson); } catch { value = o.valueJson; } return { op: o.op, path: o.path, value, why: o.why }; });
    return { summary: p.summary, ops, questions: p.questions };
  } catch (e) { throw friendly(e); }
}

/* ---------- relations between prospects ---------- */
// Run only when someone asks: compares one prospect with every other prospect in
// the database, using the research already stored (no web search).
const LinkTypes = ['owns', 'owned_by', 'same_owner', 'shared_people', 'supplies', 'buys_from', 'partner', 'merger', 'other'];
const Relations = z.object({
  links: z.array(z.object({
    otherId: z.string(),
    type: z.enum(LinkTypes),
    label: z.string(),
    detail: z.string(),
    evidence: z.array(z.object({ prospectId: z.string(), factId: z.string() })),
    basis: z.enum(['research', 'knowledge']),
    confidence: z.enum(['high', 'medium', 'low']),
  })),
  notes: z.string(),
});

// One prospect as text for the prompt. Ownership, leadership and vendor facts first.
const FIRST = ['ownership', 'leadership', 'vendors', 'news', 'other'];
function profileText(p, maxFacts) {
  const co = p.company || {};
  const facts = [...p.facts].sort((x, y) => (FIRST.includes(x.topic) ? FIRST.indexOf(x.topic) : 9) - (FIRST.includes(y.topic) ? FIRST.indexOf(y.topic) : 9)).slice(0, maxFacts);
  return `<prospect id="${p.id}" name="${p.name.replace(/"/g, "'")}">
Website: ${p.website || co.website || 'unknown'}${co.hq ? '. HQ: ' + co.hq : ''}${p.industryKey ? '. Industry: ' + (INDN[p.industryKey] || p.industryKey) : ''}
${co.description ? 'About: ' + co.description + '\n' : ''}${p.researched ? '' : 'Not researched yet: only the name and website are known.\n'}${facts.length ? 'Facts:\n' + facts.map((f) => `- ${f.id} [${f.topic || 'other'}] ${f.label}: ${f.value}`).join('\n') + '\n' : ''}${p.vendors.length ? 'Current vendors: ' + p.vendors.map((v) => `${v.vendor} (${v.category}${v.factId ? ', ' + v.factId : ''})`).join('; ') + '\n' : ''}${p.people.length ? 'Leaders: ' + p.people.map((x) => `${x.name}, ${x.title}${x.factId ? ' (' + x.factId + ')' : ''}`).join('; ') + '\n' : ''}</prospect>`;
}

function relPrompt(target, others) {
  return `Rampart Purchasing's sales team keeps a database of prospects. Find the direct links between ${target.name} and the other prospects in it.

The prospect to check:
${profileText(target, 40)}

The other prospects in the database:
${others.map((o) => profileText(o, others.length > 60 ? 8 : 20)).join('\n')}

A direct link is one of these:
- owns / owned_by: one company owns the other (a parent, subsidiary or majority owner).
- same_owner: the same parent company, investor or private-equity firm owns both.
- shared_people: the same person leads or sits on the board of both.
- supplies / buys_from: one is a named, significant supplier, vendor or customer of the other (a contract, a key account, a named vendor in the facts). A brand merely sold in a retailer's stores, or a product anyone can buy, is not a link.
- partner: a partnership, joint venture or franchise agreement between them.
- merger: they merged, or one bought the other or part of it.
- other: another direct business tie; say what it is.
Not links: being in the same industry, being competitors, being in the same city, or both using the same vendor.

The type is read from ${target.name}'s side: "owns" means ${target.name} owns the other prospect, "owned_by" that the other prospect owns ${target.name}; "supplies" that ${target.name} supplies the other prospect, "buys_from" that it buys from it.

For each link give otherId (the other prospect's id), type, label (a few words, for example "Berkshire Hathaway owns both"), detail (one or two sentences on what the link is and why it matters for selling to them), and evidence: the facts it rests on, as {"prospectId", "factId"}, from either prospect. Set basis to "research" when the facts above support it. You may also use what you know about these companies when the facts are silent, for example for prospects not researched yet: then set basis to "knowledge" and leave evidence empty, and the team will confirm it by hand. confidence: high, medium or low. Return only links you believe are real; an empty list is a good answer when there are none. Use notes for anything the team should know, such as a link you suspect but could not support.`;
}

export async function findRelations({ target, others, model, signal, usage = {} }) {
  usage.model = model;
  try {
    const r = await client.beta.messages.parse({
      ...base(model), max_tokens: 16000,
      output_config: { effort: 'medium', format: betaZodOutputFormat(Relations) },
      messages: [{ role: 'user', content: relPrompt(target, others) }],
    }, { signal });
    addUsage(usage, r);
    refusalCheck(r);
    const p = r.parsed_output;
    if (!p) throw new ClaudeError('The relations could not be read as data. Try again.');
    // Keep only links to prospects that exist, turn them into stored form (a -> b
    // for directed types) and snapshot the facts each one cites.
    const all = new Map([target, ...others].map((x) => [x.id, x]));
    const links = [];
    for (const l of p.links) {
      const o = all.get(l.otherId);
      if (!o || o.id === target.id) continue;
      let type = l.type, a = target.id, b = o.id;
      if (type === 'owned_by') { type = 'owns'; [a, b] = [b, a]; }
      if (type === 'buys_from') { type = 'supplies'; [a, b] = [b, a]; }
      if (!REL[type]) type = 'other';
      const evidence = [];
      for (const e of l.evidence) {
        const who = e.prospectId === target.id ? target : e.prospectId === o.id ? o : null;
        const f = who && who.facts.find((x) => x.id === e.factId);
        if (f && !evidence.some((x) => x.clientId === who.id && x.factId === f.id)) {
          evidence.push({ clientId: who.id, clientName: who.name, factId: f.id, label: f.label, value: f.value, quote: f.quote || '', url: f.source_url || '', title: f.source_title || '' });
        }
      }
      links.push({ a, b, type, label: l.label, detail: l.detail, evidence, basis: evidence.length ? l.basis : 'knowledge', confidence: l.confidence });
    }
    return { links, notes: p.notes };
  } catch (e) { throw friendly(e); }
}

/* ---------- live call coach ---------- */
// While a call runs, Claude reads the transcript so far and suggests what the
// salesperson should do next, and scores the prospect's fit with Rampart. The
// knowledge base sits in a cached system prompt, since every coach call of a
// call sends the same one.
const Level = z.enum(['unknown', 'weak', 'fair', 'strong']);
const Card = z.array(z.object({ key: z.enum(FIT.map((f) => f.key)), level: Level, evidence: z.string(), note: z.string() }));
const Coach = z.object({
  tips: z.array(z.object({ kind: z.enum(['ask', 'answer', 'confirm', 'caution', 'close']), text: z.string(), why: z.string(), sources: z.array(z.string()) })),
  scorecard: Card,
  heard: z.array(z.object({ item: z.string(), quote: z.string() })),
});
const CallSummary = z.object({
  summary: z.string(), scorecard: Card, verdict: z.string(), nextSteps: z.array(z.string()),
  ruleInstruction: z.string(), followUpEmail: z.string(),
});

function callSystem(kb) {
  return `You are a sales coach for Rampart Purchasing, listening to a salesperson's live call with a prospect. You help the salesperson qualify the prospect and move toward the next step: a 15-minute intro call or, better, the prospect sending 12 months of spend data for the free savings analysis.

${kb ? `The Rampart knowledge base below is your only source about Rampart (its process, terms, categories, member results, objections and voice). Never suggest saying anything about Rampart that it does not support.

<knowledge>
${kb.text}
</knowledge>` : BASIC_PROCESS}

The scorecard has these criteria:
${FIT.map((f) => `- ${f.key}: ${f.name}. ${f.hint}`).join('\n')}
Each is unknown (nothing said yet), weak, fair or strong, judged only from what the prospect actually said on the call, with evidence: a short verbatim quote from the transcript, or "" when unknown.

The transcript comes from automatic speech recognition, so expect misheard words. Lines are labelled You (the salesperson), Prospect, or Call when one microphone heard both sides; then tell the speakers apart from context. The call may be in French, English or both: write in the language the salesperson is speaking.`;
}

function callContext(c, R, D, K, W) {
  const res = (D && D.result) || {}, rv = (D && D.review) || {}, ok = (id) => !id || rv[id] !== 'no';
  const facts = (res.facts || []).filter((f) => ok(f.id)).slice(0, 15).map((f) => `- ${f.id}: ${f.label}: ${f.value}`).join('\n');
  const cats = K.rows.filter((r) => r.inc).map((r) => `- ${r.c.name} (${r.k}): est. spend ${full(r.spend)}, savings ${r.c.savingsPct}% = ${full(r.sav)} a year`).join('\n');
  const A = W && W.approach;
  return `Prospect: ${c.name}${c.website ? ' (' + c.website + ')' : ''}. Industry: ${INDN[K.ind]}. Headcount: ${K.emp ?? 'unknown'}. Sites: ${K.sites ?? 'unknown'}.
Research facts:
${facts || 'none yet'}
Current vendors: ${(res.vendors || []).filter((v) => ok(v.factId)).map((v) => `${v.vendor} (${v.category})`).join('; ') || 'none found'}
Estimated savings by category (planning estimates, not quotes):
${cats || 'none'}
${A ? `The planned approach: ${A.angle}\nCategories to lead with: ${(A.leadWith || []).map((l) => l.category || 'other').join(', ')}\nPlanned questions: ${(A.questions || []).join(' | ')}` : 'No approach plan built yet.'}`;
}
const transcriptText = (T) => T.map((l) => `[${Math.floor(l.t / 60000)}:${String(Math.floor((l.t % 60000) / 1000)).padStart(2, '0')}] ${l.who === 'rep' ? 'You' : l.who === 'prospect' ? 'Prospect' : 'Call'}: ${l.text}`).join('\n');

async function callParse({ model, schema, system, user, usage, maxTokens }) {
  usage.model = model;
  try {
    const r = await client.beta.messages.parse({
      ...base(model), max_tokens: maxTokens,
      output_config: { effort: 'low', format: betaZodOutputFormat(schema) },
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: user }],
    });
    addUsage(usage, r);
    refusalCheck(r);
    if (!r.parsed_output) throw new ClaudeError('The coach reply could not be read as data.');
    return r.parsed_output;
  } catch (e) { throw friendly(e); }
}

export function callKnowledge(K) { return knowledgeFor({ categories: K.rows.filter((r) => r.inc).map((r) => r.k), industry: K.ind }); }

export async function coachCall({ client: c, rules, dd, K, wf, kb, call, model, usage = {} }) {
  const prev = call.tips.slice(0, 12).map((t) => `- (${t.kind}) ${t.text}`).join('\n') || 'none';
  const card = (call.scorecard || []).map((s) => `- ${s.key}: ${s.level}${s.evidence ? ' ("' + s.evidence + '")' : ''}`).join('\n') || 'not scored yet';
  const out = await callParse({
    model, schema: Coach, usage, maxTokens: 4000, system: callSystem(kb),
    user: `${callContext(c, rules, dd, K, wf)}

Scorecard so far:
${card}

Tips already given (do not repeat them):
${prev}

Transcript so far:
${transcriptText(call.transcript)}

Give at most three new tips for what the salesperson should do in the next minute, focused on the latest exchange: a question to ask (ask), an answer to an objection the prospect just raised (answer), something to confirm (confirm), something to avoid saying (caution), or a move toward the next step (close). Keep each under 30 words, with why in under 15 words and sources (kb:<section id> or research fact ids). Return no tips if nothing new is worth saying. Update every scorecard criterion from the whole call. heard: concrete facts the prospect stated that matter for pricing or planning (spend amounts, vendors, number of sites or vehicles, contract end dates, decision makers), each with its quote; only new ones.`,
  });
  return out;
}

export async function summarizeCall({ client: c, rules, dd, K, wf, kb, call, model, usage = {} }) {
  return callParse({
    model, schema: CallSummary, usage, maxTokens: 6000, system: callSystem(kb),
    user: `${callContext(c, rules, dd, K, wf)}

The call has ended. Transcript:
${transcriptText(call.transcript)}

Write: summary (four to six sentences on what was learned and agreed), scorecard (every criterion, final), verdict (one sentence: how strong a fit and why), nextSteps (concrete, with who does what), ruleInstruction (the pricing facts the prospect stated, written as a plain-words instruction for this client's savings rules, for example "Parcel spend is $240k a year with UPS. The uniform contract with Cintas runs to June 2027, so leave uniforms out for now."; "" if none were stated), followUpEmail (plain text, under 150 words, in the prospect's language, recapping and proposing the agreed next step, in Rampart's voice).`,
  });
}
