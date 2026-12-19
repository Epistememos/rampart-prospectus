// Logic shared by the server (Node) and the browser: the default rulebook,
// the savings/investment calculation, rule edits, and the proposal text.

export const IND = [
  ['mfg', 'Manufacturing'], ['dist', 'Distribution & logistics'], ['retail', 'Retail'], ['hosp', 'Hospitality & food service'],
  ['health', 'Healthcare & clinics'], ['cons', 'Construction & trades'], ['prof', 'Professional services & nonprofits'],
  ['fin', 'Financial services & insurance'], ['tech', 'Technology & software'], ['gov', 'Government & public sector'],
  ['nat', 'Natural resources'], ['agri', 'Agriculture'], ['edu', 'Education'], ['other', 'Other'],
];
// How a category's spend is estimated when the client has not given it:
// employees (headcount × spend per employee for the industry), vehicles (fleet
// size × spend per vehicle) or sites (number of sites × spend per site). When
// the driver's count is unknown, the category falls back to employees.
export const DRIVERS = { employees: 'employees', vehicles: 'vehicles', sites: 'sites' };
export const INDN = Object.fromEntries(IND);
// The live-call scorecard: how well a prospect fits Rampart, from what they say on
// the call (drawn from the knowledge base's fit and process sections). Each
// criterion is unknown, weak, fair or strong; the score is out of 100.
export const FIT = [
  { key: 'spend', name: 'Spend in our categories', hint: 'They buy in Rampart categories, and roughly how much.' },
  { key: 'sites', name: 'Spread-out buying', hint: 'Many sites, cards, Amazon or local counters, with no central contract.' },
  { key: 'pain', name: 'Reason to act', hint: 'Overpaying, margin pressure, growth, a new leader, a bad renewal.' },
  { key: 'timing', name: 'Contract timing', hint: 'Renewals coming up, or nothing locking them in.' },
  { key: 'authority', name: 'Decision maker', hint: 'They decide, or the person who does is involved.' },
  { key: 'data', name: 'Will share spend data', hint: 'Agrees to send 12 months of invoices or let us pull them.' },
];
export const FIT_LEVELS = { unknown: 0, weak: 1, fair: 2, strong: 3 };
export function fitScore(card) {
  const by = Object.fromEntries((card || []).map((c) => [c.key, c]));
  const pts = FIT.reduce((n, f) => n + (FIT_LEVELS[(by[f.key] || {}).level] || 0), 0);
  return { score: Math.round((pts / (FIT.length * 3)) * 100), known: FIT.filter((f) => by[f.key] && by[f.key].level !== 'unknown').length };
}

// Direct links between two prospects. Directed types read "a <fwd> b" (GEICO is
// owned by Berkshire: a = Berkshire, b = GEICO); the others read the same both ways.
// color is for the dark relationship graph and the dots beside each link.
export const REL = {
  owns: { name: 'Ownership', fwd: 'owns', back: 'is owned by', directed: true, color: '#f2c66d' },
  same_owner: { name: 'Same owner', fwd: 'has the same owner as', color: '#e59bc4' },
  shared_people: { name: 'Shared leaders', fwd: 'shares leaders with', color: '#7cd4b8' },
  supplies: { name: 'Supplier and customer', fwd: 'supplies', back: 'buys from', directed: true, color: '#f0956a' },
  partner: { name: 'Partnership', fwd: 'partners with', color: '#8fb3f2' },
  merger: { name: 'Merger or acquisition', fwd: 'merged with or acquired', color: '#c9a3f2' },
  other: { name: 'Other direct link', fwd: 'is linked to', color: '#b8c2c0' },
};
export const SIGN = {
  ships: 'Ships product', fleet: 'Runs a vehicle fleet', forklifts: 'Uses forklifts or propane',
  uniforms: 'Uniformed workforce', expanding: 'Expanding or opening sites', pe: 'Private-equity backed',
  newleader: 'New finance or operations leader', gpo: 'Already in a GPO',
};
// Annual spend per employee in USD, by industry, in IND order:
// mfg, dist, retail, hosp, health, cons, prof, fin, tech, gov, nat, agri, edu, other.
const spe = (a) => Object.fromEntries(IND.map(([k], i) => [k, a[i]]));

export const DEFAULT_RULES = {
  title: 'Rampart standard rulebook',
  hourlyRate: 60,
  baseOnboardingHours: 6,
  // Rolling out to each extra site (deliveries, accounts, staff briefings) takes client time too.
  onboardingHoursPerSite: 0.5,
  scenarios: { conservative: 0.5, expected: 1, stretch: 1.25 },
  headcountOverride: null,
  industryOverride: null,
  sitesOverride: null,
  vehiclesOverride: null,
  spendOverrides: {},
  categories: {
    parcels: { name: 'Small parcels', include: true, savingsPct: 30, hours: 12, oneTimeCost: 0, driver: 'employees', signals: { ships: 2 }, spendPerEmployee: spe([300, 1500, 300, 50, 150, 80, 120, 60, 150, 60, 60, 50, 40, 100]), integration: 'Sign the carrier participation agreement (either side can exit on 30 days notice), then load the new account numbers into shipping software.' },
    propane: { name: 'Propane', include: true, savingsPct: 29, hours: 6, oneTimeCost: 0, driver: 'employees', signals: { forklifts: 2 }, spendPerEmployee: spe([250, 400, 60, 300, 20, 400, 0, 0, 0, 120, 600, 900, 80, 50]), integration: 'Check who owns the tanks and any removal fee in the current supply agreement. Propane has its own service terms.' },
    uniforms: { name: 'Uniform rental', include: true, savingsPct: 28, hours: 10, oneTimeCost: 0, driver: 'employees', signals: { uniforms: 1.8 }, spendPerEmployee: spe([350, 300, 120, 250, 200, 250, 10, 5, 5, 150, 400, 150, 30, 80]), integration: 'Find the current rental contract end date and any garment buyout clause before switching. Uniform rental has its own service terms.' },
    paint: { name: 'Paint', include: true, savingsPct: 24, hours: 3, oneTimeCost: 0, driver: 'sites', perSite: 1500, signals: {}, spendPerEmployee: spe([200, 30, 50, 60, 20, 600, 10, 10, 10, 80, 150, 80, 80, 40]), integration: 'Open a contract account and match current products and colours like for like.' },
    carparts: { name: 'Car parts', include: true, savingsPct: 22, hours: 4, oneTimeCost: 0, driver: 'vehicles', perVehicle: 1500, signals: { fleet: 2.5 }, spendPerEmployee: spe([50, 400, 40, 20, 10, 500, 20, 10, 10, 150, 600, 500, 30, 50]), integration: 'Add fleet locations to the parts account and share the vehicle list.' },
    office: { name: 'Office supplies', include: true, savingsPct: 15, hours: 3, oneTimeCost: 0, driver: 'employees', signals: {}, spendPerEmployee: spe([80, 80, 60, 60, 250, 60, 400, 350, 300, 250, 60, 30, 300, 150]), integration: 'Move the account to contract pricing; staff keep ordering the usual way.' },
    packaging: { name: 'Packaging', include: true, savingsPct: 11, hours: 8, oneTimeCost: 0, driver: 'employees', signals: { ships: 1.5 }, spendPerEmployee: spe([900, 1200, 400, 400, 30, 20, 20, 10, 40, 20, 40, 300, 10, 200]), integration: 'Match each packaging spec and approve samples before the first order.' },
    mro: { name: 'MRO supplies', include: true, savingsPct: 10, hours: 8, oneTimeCost: 0, driver: 'employees', signals: {}, spendPerEmployee: spe([1200, 500, 250, 200, 150, 600, 50, 80, 100, 300, 1500, 700, 200, 250]), integration: 'Load contract pricing or a punchout catalogue into the purchasing system, site by site.' },
  },
  notes: [
    "Savings percentages are Rampart's published median savings per member, by category.",
    'Spend per employee, per vehicle and per site, implementation hours and the hourly rate are planning assumptions. Replace them with real figures as you learn them.',
    "Rampart charges members nothing (vendors pay an admin fee), so the investment is the client's own staff time plus any one-time switching costs.",
  ],
};
export const TOP = ['title', 'hourlyRate', 'baseOnboardingHours', 'onboardingHoursPerSite', 'scenarios', 'headcountOverride', 'industryOverride', 'sitesOverride', 'vehiclesOverride', 'spendOverrides', 'categories', 'notes'];

export const clone = (o) => JSON.parse(JSON.stringify(o));
export const num = (v) => {
  if (v == null || v === '' || typeof v === 'boolean') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : null;
};
export const money = (n) => {
  n = Math.round(n || 0); const a = Math.abs(n);
  const s = a >= 1e6 ? '$' + (a / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : a >= 1e4 ? '$' + Math.round(a / 1e3) + 'k' : a >= 1e3 ? '$' + (a / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : '$' + a;
  return (n < 0 ? '-' : '') + s;
};
export const full = (n) => '$' + Math.round(n || 0).toLocaleString('en-US');
// The exact payback, for the justification: months, or days, hours or minutes when short.
export function payExact(p) {
  if (p == null) return 'n/a';
  const d = p * 30.44, h = d * 24;
  return d >= 30 ? p.toFixed(1) + ' months' : d >= 1 ? d.toFixed(1) + ' days' : h >= 1 ? h.toFixed(1) + ' hours' : Math.max(1, Math.round(h * 60)) + ' minutes';
}
// Payback in months as text. Under one week says so rather than rounding up to "1 wk".
export const payTxt = (p) => p == null ? 'n/a' : p * 4.33 < 0.5 ? 'under 1 wk' : p < 1 ? Math.round(p * 4.33) + ' wk' : p.toFixed(1) + ' mo';

// A fact counts unless a rep rejected it.
const counts = (review, id) => !id || review[id] !== 'no';

// A company count (sites, vehicles) from the rules if set there, else from the
// research if its fact was not rejected. src: 'rules' | 'research' | null.
function countOf(R, D, ovKey, found) {
  const rv = (D && D.review) || {}, ov = num(R[ovKey]);
  if (ov != null) return { v: ov, src: 'rules', factId: null };
  if (found && num(found.number) != null && num(found.number) > 0 && counts(rv, found.factId)) return { v: num(found.number), src: 'research', factId: found.factId || null };
  return { v: null, src: null, factId: null };
}

export function calc(R, D) {
  const res = (D && D.result) || {}, rv = (D && D.review) || {};
  // Industry: set in the rules, else classified by the research, else Other.
  const indOv = INDN[R.industryOverride] ? R.industryOverride : null;
  const ind = indOv || (INDN[res.industryKey] ? res.industryKey : 'other');
  const indSrc = indOv ? 'rules' : INDN[res.industryKey] && res.industryKey !== 'other' ? 'research' : 'none';
  let emp = num(R.headcountOverride), empSrc = 'set in the rules';
  if (emp == null && res.employees && num(res.employees.number) != null && counts(rv, res.employees.factId)) {
    emp = num(res.employees.number); empSrc = 'from due diligence' + (res.employees.factId ? ', fact ' + res.employees.factId : '');
  }
  const sites = countOf(R, D, 'sitesOverride', res.locations), vehicles = countOf(R, D, 'vehiclesOverride', res.fleetVehicles);
  const sig = {};
  for (const k in (res.signals || {})) { const s = res.signals[k]; if (s && s.present && counts(rv, s.factId)) sig[k] = 1; }
  const rate = num(R.hourlyRate) || 0, sc = R.scenarios || {};
  // Rules saved before drivers existed lack driver, per-vehicle and per-site
  // figures and the newer industries: those fall back to the standard rulebook.
  const std = (k) => DEFAULT_RULES.categories[k] || {};
  const rows = Object.entries(R.categories || {}).map(([k, c]) => {
    const d = std(k), driver = DRIVERS[c.driver] ? c.driver : DRIVERS[d.driver] ? d.driver : 'employees';
    const per = num(c.spendPerEmployee && c.spendPerEmployee[ind]) ?? num(d.spendPerEmployee && d.spendPerEmployee[ind])
      ?? num(c.spendPerEmployee && c.spendPerEmployee.other) ?? 0;
    const perVehicle = num(c.perVehicle) ?? num(d.perVehicle), perSite = num(c.perSite) ?? num(d.perSite);
    const ov = num(R.spendOverrides && R.spendOverrides[k]);
    // how: what the spend was calculated from. Buying-signal multipliers only adjust
    // the per-employee estimate; a vehicle or site count already reflects them.
    let spend = 0, how = { by: 'none' }, m = 1; const sigUsed = [];
    if (ov != null) { spend = ov; how = { by: 'given' }; }
    else if (driver === 'vehicles' && vehicles.v && perVehicle != null) { spend = vehicles.v * perVehicle; how = { by: 'vehicles', n: vehicles.v, rate: perVehicle }; }
    else if (driver === 'sites' && sites.v && perSite != null) { spend = sites.v * perSite; how = { by: 'sites', n: sites.v, rate: perSite }; }
    else if (emp) {
      for (const s in (c.signals || {})) if (sig[s]) { const x = num(c.signals[s]) || 1; m *= x; sigUsed.push({ key: s, x }); }
      spend = emp * per * m; how = { by: 'employees', n: emp, rate: per, fallback: driver !== 'employees' ? driver : null };
    }
    const inc = c.include !== false && spend > 0;
    const sav = inc ? spend * (num(c.savingsPct) || 0) / 100 : 0, hrs = inc ? num(c.hours) || 0 : 0, one = inc ? num(c.oneTimeCost) || 0 : 0;
    return { k, c, spend, inc, excluded: c.include === false, sav, hrs, one, inv: hrs * rate + one, per, mult: m, sigUsed, given: ov != null, how, driver,
      basis: ov != null ? 'Given by client' : how.by === 'vehicles' ? 'Per vehicle' : how.by === 'sites' ? 'Per site' : emp ? 'Estimated' + (m !== 1 ? ', signals ×' + (+m.toFixed(2)) : '') : 'No basis yet' };
  }).sort((a, b) => b.sav - a.sav);
  const any = rows.some((r) => r.inc), med = rows.reduce((s, r) => s + r.sav, 0);
  const base = any ? (num(R.baseOnboardingHours) || 0) : 0;
  const perSiteH = num(R.onboardingHoursPerSite) ?? DEFAULT_RULES.onboardingHoursPerSite;
  const siteHours = any && sites.v > 1 ? Math.round((sites.v - 1) * perSiteH * 10) / 10 : 0;
  const exp = med * (num(sc.expected) ?? 1), cons = med * (num(sc.conservative) ?? 0.5), str = med * (num(sc.stretch) ?? 1.25);
  const hours = base + siteHours + rows.reduce((s, r) => s + r.hrs, 0), one = rows.reduce((s, r) => s + r.one, 0), invest = hours * rate + one;
  return { ind, indSrc, emp, empSrc, sites, vehicles, sig, rows, exp, cons, str, hours, one, invest, rate, base, siteHours, perSiteH, pay: exp > 0 ? invest / (exp / 12) : null };
}

// Where each headline figure comes from: every input with its source, for the
// workspace's justification cards and the proposal. K = calc(R, dd); n = the
// rules version. A value is "standard" when it equals the built-in rulebook's;
// otherwise it was changed in this client's rules.
export function explain({ K, R, dd, n }) {
  const res = (dd && dd.result) || {}, rv = (dd && dd.review) || {}, ver = (dd && dd.verification) || {};
  const facts = res.facts || [], D = DEFAULT_RULES, same = (a, b) => num(a) != null && num(a) === num(b);
  const fact = (id) => {
    const f = id && facts.find((x) => x.id === id);
    return f ? { id: f.id, label: f.label, value: f.value, quote: f.quote || '', url: f.source_url || '', title: f.source_title || '', asOf: f.as_of || null, verified: (ver[f.id] || {}).status || null, review: rv[f.id] || null } : null;
  };
  const sigFact = (k) => fact(res.signals && res.signals[k] && res.signals[k].factId);
  const inc = K.rows.filter((r) => r.inc), sc = R.scenarios || {};
  const countInfo = (c) => c.v == null ? null : { value: c.v, fromRules: c.src === 'rules', fact: fact(c.factId) };
  // Claude's own estimate of a category's spend, made during the research as a
  // cross-check. gap: it differs from the formula by more than 3x either way.
  const ests = res.spendEstimates && typeof res.spendEstimates === 'object' ? res.spendEstimates : null;
  // usd 0 means Claude judged that the category does not apply to this company.
  const claude = (k, spend) => {
    const e = ests && ests[k]; const usd = e && num(e.usd);
    if (usd == null || usd < 0) return null;
    const ratio = spend > 0 ? usd / spend : null;
    return { usd, none: usd === 0, basis: String(e.basis || ''), facts: (Array.isArray(e.factIds) ? e.factIds : []).map(fact).filter(Boolean), ratio, gap: ratio != null && (ratio > 3 || ratio < 1 / 3) };
  };
  return {
    n,
    headcount: K.emp == null ? null : num(R.headcountOverride) != null
      ? { value: K.emp, fromRules: true, fact: null }
      : { value: K.emp, fromRules: false, fact: fact(res.employees && res.employees.factId) },
    sites: countInfo(K.sites), vehicles: countInfo(K.vehicles),
    industry: INDN[K.ind], industrySrc: K.indSrc, industryFound: K.indSrc === 'research',
    signals: Object.keys(K.sig).map((k) => ({ key: k, name: SIGN[k], fact: sigFact(k), used: inc.some((r) => r.sigUsed.some((s) => s.key === k)) })),
    hasEstimates: !!ests,
    lines: inc.map((r) => {
      const dc = D.categories[r.k] || {}, h = r.how;
      const stdRate = h.by === 'vehicles' ? dc.perVehicle : h.by === 'sites' ? dc.perSite : dc.spendPerEmployee && dc.spendPerEmployee[K.ind];
      return {
        k: r.k, name: r.c.name, spend: r.spend, sav: r.sav, pct: num(r.c.savingsPct), pctStd: same(dc.savingsPct, r.c.savingsPct),
        given: r.given, by: h.by, count: h.n, rate: h.rate, rateStd: same(stdRate, h.rate), fallback: h.fallback || null,
        per: r.per, perStd: same(dc.spendPerEmployee && dc.spendPerEmployee[K.ind], r.per),
        signals: r.sigUsed.map((s) => ({ name: SIGN[s.key], x: s.x, fact: sigFact(s.key) })),
        hrs: r.hrs, hrsStd: same(dc.hours, r.c.hours), one: r.one,
        claude: claude(r.k, r.spend),
      };
    }),
    // zero: the estimate ran but came to $0 (for example propane for an insurer)
    left: K.rows.filter((r) => !r.inc).map((r) => ({ name: r.c.name, excluded: r.excluded, zero: !r.excluded && r.how.by !== 'none' })),
    total: inc.reduce((s, r) => s + r.sav, 0),
    factors: { conservative: num(sc.conservative) ?? 0.5, expected: num(sc.expected) ?? 1, stretch: num(sc.stretch) ?? 1.25 },
    rate: K.rate, rateStd: same(D.hourlyRate, R.hourlyRate), base: K.base, baseStd: same(D.baseOnboardingHours, R.baseOnboardingHours),
    siteHours: K.siteHours, perSiteH: K.perSiteH, perSiteHStd: same(D.onboardingHoursPerSite, K.perSiteH),
    hours: K.hours, one: K.one, invest: K.invest, exp: K.exp, cons: K.cons, str: K.str, pay: K.pay,
  };
}
// How a category's annual spend was set, e.g. "13,618 vehicles × $1,500 per
// vehicle" or "29,000 employees × $50 per employee × 2 (ships product)".
export function spendHow(E, L, { facts = true } = {}) {
  if (L.given) return 'Actual spend given by the client';
  const n = (x) => Number(x).toLocaleString('en-US');
  if (L.by === 'vehicles') return `${n(L.count)} vehicles × ${full(L.rate)} per vehicle`;
  if (L.by === 'sites') return `${n(L.count)} sites × ${full(L.rate)} per site`;
  return `${n(L.count)} employees × ${full(L.rate)} per employee`
    + L.signals.map((s) => ` × ${+s.x.toFixed(2)} (${s.name.toLowerCase()}${facts && s.fact ? ', fact ' + s.fact.id : ''})`).join('');
}

const FIELD = { savingsPct: 'savings %', include: 'included', hours: 'client hours', oneTimeCost: 'one-time cost', integration: 'integration note', name: 'name', driver: 'estimated from', perVehicle: 'spend per vehicle', perSite: 'spend per site' };
export function label(path, R) {
  const p = path.split('.'); const cn = (k) => (R.categories && R.categories[k] && R.categories[k].name) || k;
  if (p[0] === 'categories') {
    if (p.length === 2) return 'Category ' + cn(p[1]);
    if (p[2] === 'spendPerEmployee') return cn(p[1]) + ': spend per employee, ' + (INDN[p[3]] || p[3]);
    if (p[2] === 'signals') return cn(p[1]) + ': multiplier when ' + (SIGN[p[3]] || p[3]).toLowerCase();
    return cn(p[1]) + ': ' + (FIELD[p[2]] || p.slice(2).join('.'));
  }
  if (p[0] === 'spendOverrides') return cn(p[1]) + ': actual annual spend';
  if (p[0] === 'scenarios') return 'Scenario factor, ' + p[1];
  return ({ hourlyRate: 'Hourly cost of client staff', baseOnboardingHours: 'Base onboarding hours', onboardingHoursPerSite: 'Onboarding hours per extra site', headcountOverride: 'Headcount', industryOverride: 'Industry', sitesOverride: 'Number of sites', vehiclesOverride: 'Fleet vehicles', title: 'Rulebook title', notes: 'Note added' })[p[0]] || path;
}
export const fmtv = (v) => v === undefined || v === null ? 'none' : typeof v === 'boolean' ? (v ? 'yes' : 'no')
  : typeof v === 'object' ? (v.name ? 'new category: ' + v.name : JSON.stringify(v).slice(0, 80))
  : typeof v === 'number' ? v.toLocaleString('en-US') : String(v);

function coerce(p, v) {
  const k = p[p.length - 1];
  if (p[0] === 'categories' && p.length === 2) {
    return v && typeof v === 'object' && typeof v.name === 'string' && num(v.savingsPct) != null
      ? { include: true, hours: 0, oneTimeCost: 0, signals: {}, spendPerEmployee: {}, integration: '', ...v, savingsPct: num(v.savingsPct) } : undefined;
  }
  if (k === 'include') return v === true || v === 'true' ? true : v === false || v === 'false' ? false : undefined;
  if (['name', 'integration', 'title'].includes(k)) return typeof v === 'string' ? v : undefined;
  if (p[0] === 'notes') return Array.isArray(v) ? v.map(String) : undefined;
  if (k === 'driver') return DRIVERS[v] ? v : undefined;
  if (p[0] === 'industryOverride') {
    if (v === null) return null;
    const s = String(v).toLowerCase();
    return INDN[s] ? s : (IND.find(([, n]) => n.toLowerCase() === s) || [])[0];
  }
  if (['headcountOverride', 'sitesOverride', 'vehiclesOverride', 'spendOverrides'].includes(p[0])) { if (v === null) return null; const n = num(v); return n != null && n >= 0 ? n : undefined; }
  const n = num(v); if (n == null || n < 0) return undefined;
  if (k === 'savingsPct' && n > 100) return undefined;
  return n;
}

// ops: [{op:'set'|'remove'|'note', path, value, why}]
export function applyOps(R, ops) {
  const N = clone(R), diff = [], errs = [];
  for (const o of (Array.isArray(ops) ? ops : [])) {
    if (!o || typeof o !== 'object') continue;
    if (o.op === 'note') { const t = String(o.value || '').trim(); if (t) { N.notes = [...(N.notes || []), t]; diff.push({ path: 'notes', from: null, to: t, why: o.why || '' }); } continue; }
    const path = String(o.path || ''), p = path.split('.').filter(Boolean);
    if (!p.length || !TOP.includes(p[0])) { errs.push('Skipped an edit to an unknown setting: ' + path); continue; }
    if (p.some((s) => s === '__proto__' || s === 'constructor' || s === 'prototype')) { errs.push('Skipped ' + path); continue; }
    if (p[0] === 'categories' && p.length > 2 && !(N.categories || {})[p[1]]) { errs.push('Skipped ' + path + ': no such category'); continue; }
    let obj = N; for (let i = 0; i < p.length - 1; i++) { if (obj[p[i]] == null || typeof obj[p[i]] !== 'object') obj[p[i]] = {}; obj = obj[p[i]]; }
    const key = p[p.length - 1], from = obj[key];
    if (o.op === 'remove') {
      if (p[0] === 'categories' && p.length > 2) { errs.push('Skipped removing ' + path + '; set it instead'); continue; }
      delete obj[key]; diff.push({ path, from: from ?? null, to: null, why: o.why || '' }); continue;
    }
    const v = coerce(p, o.value);
    if (v === undefined) { errs.push('Skipped ' + label(path, N) + ': the value ' + JSON.stringify(o.value) + ' is not valid'); continue; }
    if (p[0] === 'spendOverrides' && v === null) delete obj[key]; else obj[key] = v;
    diff.push({ path, from: from ?? null, to: v, why: o.why || '' });
  }
  return { next: N, diff, errs };
}

export function validRules(R) {
  if (!R || typeof R !== 'object' || !R.categories || typeof R.categories !== 'object') return 'The rules need a "categories" object.';
  const ks = Object.keys(R.categories); if (!ks.length) return 'The rules have no categories.';
  for (const k of ks) { const c = R.categories[k]; if (!c || typeof c.name !== 'string' || num(c.savingsPct) == null) return 'Category "' + k + '" needs a name and a savingsPct.'; }
  return '';
}

// The proposal's "How we worked out these numbers" section, written for the client.
const cell = (s) => String(s).replace(/\|/g, '/').replace(/\s+/g, ' ');
const srcMd = (f) => f ? `${f.title || 'source'}${f.url ? ' (' + f.url + ')' : ''}${f.quote ? ': "' + f.quote + '"' : ''}${f.verified === 'quote_found' ? ', quote confirmed on the page' : ''}` : '';
function justification(E) {
  const L = ['', '## How we worked out these numbers', ''];
  if (!E.lines.length) return [...L, 'We do not have your headcount or spend figures yet, so there is no estimate. Share either and we will work one out.'];
  L.push(`### Expected savings: ${full(E.exp)} a year`, '',
    "For each category, we multiply your annual spend by Rampart's median savings for that category, then add the categories up.", '');
  const uses = (by) => E.lines.some((l) => l.by === by);
  const countLine = (label, unit, c) => c && (c.fromRules ? `- ${label}: ${c.value.toLocaleString('en-US')} ${unit}, a figure provided to us.`
    : `- ${label}: ${c.value.toLocaleString('en-US')} ${unit}${c.fact ? ', from ' + srcMd(c.fact) : ''}.`);
  if (uses('employees')) L.push(countLine('Headcount', 'employees', E.headcount));
  if (uses('vehicles')) L.push(countLine('Fleet', 'vehicles', E.vehicles));
  if (uses('sites')) L.push(countLine('Sites', 'sites', E.sites));
  if (uses('employees')) L.push(`- Spend per employee: typical annual figures for ${E.industry === 'Other' ? 'businesses in general' : E.industry.toLowerCase() + ' businesses'}${E.lines.some((l) => l.by === 'employees' && !l.rateStd) ? ', adjusted for your business where marked' : ''}.`);
  if (uses('vehicles') || uses('sites')) L.push('- Spend per vehicle and per site: typical annual figures for fleet parts and facility paint.');
  for (const s of E.signals.filter((x) => x.used)) L.push(`- ${s.name}: raises the estimate for the categories it affects${s.fact ? '. Source: ' + srcMd(s.fact) : ''}.`);
  L.push('', '| Category | Annual spend | How we set the spend | Savings % | Savings per year |', '|---|---|---|---|---|');
  for (const l of E.lines) L.push(`| ${cell(l.name)} | ${full(l.spend)} | ${cell(l.given ? 'Figure you gave us' : spendHow(E, l, { facts: false }) + (l.rateStd ? '' : ' (adjusted)'))} | ${l.pct}%${l.pctStd ? '' : ' (adjusted)'} | ${full(l.sav)} |`);
  L.push(`| **Total** | | | | **${full(E.total)}** |`, '');
  if (E.factors.expected !== 1) L.push(`The expected case is ${E.factors.expected} × this total.`);
  L.push(`The conservative case is ${E.factors.conservative} × the total (${full(E.cons)}) and the stretch case ${E.factors.stretch} × (${full(E.str)}).`);
  if (E.left.length) L.push(`Not included: ${E.left.map((l) => l.name + (l.excluded ? ' (left out for now)' : l.zero ? ' (little or no spend expected for your business)' : ' (no spend figure yet)')).join(', ')}.`);
  const catHours = E.lines.filter((l) => l.hrs).map((l) => `${l.name} ${l.hrs}`).join(', ');
  L.push('', `### One-time investment: ${full(E.invest)}`, '',
    "- Rampart's fee: $0. Vendors pay Rampart an admin fee on what members buy.",
    `- Your team's time: ${E.base} hours of onboarding${E.siteHours ? ` + ${E.siteHours.toLocaleString('en-US')} hours to roll out across ${E.sites.value.toLocaleString('en-US')} sites (${E.perSiteH} hours per extra site)` : ''}${catHours ? ' + ' + (E.hours - E.base - E.siteHours) + ' hours across categories (' + catHours + ')' : ''} = ${E.hours.toLocaleString('en-US')} hours at ${full(E.rate)} an hour = ${full(E.hours * E.rate)}.`,
    `- One-time switching costs: ${E.one ? full(E.one) + ' (' + E.lines.filter((l) => l.one).map((l) => `${l.name} ${full(l.one)}`).join(', ') + ')' : '$0'}.`,
    "- Hours and the hourly rate are planning figures. We replace them with your team's real figures once we know them.");
  L.push('', `### Payback: ${payTxt(E.pay)}`, '');
  L.push(E.pay == null ? 'No payback period until there are expected savings.'
    : `${full(E.invest)} one-time investment ÷ ${full(E.exp / 12)} of expected savings a month (${full(E.exp)} ÷ 12) = ${payExact(E.pay)}.`);
  return L;
}

export function proposal({ client, version, K, dd, wf, date }) {
  const R = version.rules, res = dd && dd.result, rv = (dd && dd.review) || {}, ver = (dd && dd.verification) || {}, W = wf && wf.result;
  const L = [`# Rampart Purchasing savings proposal: ${client.name}`, '', `Prepared ${date}. Rules version v${version.n}.`, '', '## Summary', '',
    `- Expected savings: ${full(K.exp)} a year (conservative ${full(K.cons)}, stretch ${full(K.str)}).`,
    `- One-time investment: ${full(K.invest)}, made up of ${K.hours.toLocaleString('en-US')} hours of your team's time at ${full(K.rate)} an hour and ${full(K.one)} of switching costs.`,
    "- Rampart's fee: $0. Vendors pay Rampart an admin fee on what members buy. No minimum spend and no exclusivity.",
    `- Payback: ${payTxt(K.pay)}.`];
  L.push(...justification(explain({ K, R, dd, n: version.n })));
  if (res) {
    L.push('', '## What we found about ' + client.name, '');
    (res.facts || []).filter((f) => rv[f.id] !== 'no').forEach((f) => {
      const v = ver[f.id];
      L.push(`- ${f.label}: ${f.value}. Source: ${f.source_title || ''} ${f.source_url || ''}${f.as_of ? ' (as of ' + f.as_of + ')' : ''}${v && v.status === 'quote_found' ? '. Quote confirmed on the page.' : ''}${rv[f.id] === 'ok' ? ' Checked by our team.' : ''}`);
    });
  }
  if (W) {
    L.push('', '## How Rampart would be integrated', '', W.summary || '');
    (W.phases || []).forEach((p) => { L.push('', `### ${p.name} (${p.when || ''})`, ''); (p.steps || []).forEach((s) => L.push(`- ${s.title} (${s.owner || 'Both'}${s.clientRole ? ', ' + s.clientRole : ''}): ${s.detail || ''}`)); });
    if ((W.risks || []).length) { L.push('', '## Risks and how we handle them', ''); W.risks.forEach((r) => L.push(`- ${r.risk} ${r.mitigation}`)); }
  }
  L.push('', '## Assumptions', ''); (R.notes || []).forEach((n) => L.push('- ' + n));
  L.push('- These are estimates based on median savings, not quotes. A line-by-line analysis of your invoices, usually ready within 24 hours, gives exact figures.');
  return L.join('\n');
}
