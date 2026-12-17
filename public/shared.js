// Logic shared by the server (Node) and the browser: the default rulebook,
// the savings/investment calculation, rule edits, and the proposal text.

export const IND = [
  ['mfg', 'Manufacturing'], ['dist', 'Distribution & logistics'], ['hosp', 'Hospitality & food service'],
  ['health', 'Healthcare & clinics'], ['cons', 'Construction & trades'], ['prof', 'Professional services & nonprofits'],
  ['nat', 'Natural resources'], ['agri', 'Agriculture'], ['edu', 'Education'], ['other', 'Other'],
];
export const INDN = Object.fromEntries(IND);
export const SIGN = {
  ships: 'Ships product', fleet: 'Runs a vehicle fleet', forklifts: 'Uses forklifts or propane',
  uniforms: 'Uniformed workforce', expanding: 'Expanding or opening sites', pe: 'Private-equity backed',
  newleader: 'New finance or operations leader', gpo: 'Already in a GPO',
};
const spe = (a) => Object.fromEntries(IND.map(([k], i) => [k, a[i]]));

export const DEFAULT_RULES = {
  title: 'Rampart standard rulebook',
  hourlyRate: 60,
  baseOnboardingHours: 6,
  scenarios: { conservative: 0.5, expected: 1, stretch: 1.25 },
  headcountOverride: null,
  spendOverrides: {},
  categories: {
    parcels: { name: 'Small parcels', include: true, savingsPct: 30, hours: 12, oneTimeCost: 0, signals: { ships: 2 }, spendPerEmployee: spe([300, 1500, 50, 150, 80, 120, 60, 50, 40, 100]), integration: 'Sign the carrier participation agreement (either side can exit on 30 days notice), then load the new account numbers into shipping software.' },
    propane: { name: 'Propane', include: true, savingsPct: 29, hours: 6, oneTimeCost: 0, signals: { forklifts: 2 }, spendPerEmployee: spe([250, 400, 300, 20, 400, 0, 600, 900, 80, 50]), integration: 'Check who owns the tanks and any removal fee in the current supply agreement. Propane has its own service terms.' },
    uniforms: { name: 'Uniform rental', include: true, savingsPct: 28, hours: 10, oneTimeCost: 0, signals: { uniforms: 1.8 }, spendPerEmployee: spe([350, 300, 250, 200, 250, 10, 400, 150, 30, 80]), integration: 'Find the current rental contract end date and any garment buyout clause before switching. Uniform rental has its own service terms.' },
    paint: { name: 'Paint', include: true, savingsPct: 24, hours: 3, oneTimeCost: 0, signals: {}, spendPerEmployee: spe([200, 30, 60, 20, 600, 10, 150, 80, 80, 40]), integration: 'Open a contract account and match current products and colours like for like.' },
    carparts: { name: 'Car parts', include: true, savingsPct: 22, hours: 4, oneTimeCost: 0, signals: { fleet: 2.5 }, spendPerEmployee: spe([50, 400, 20, 10, 500, 20, 600, 500, 30, 50]), integration: 'Add fleet locations to the parts account and share the vehicle list.' },
    office: { name: 'Office supplies', include: true, savingsPct: 15, hours: 3, oneTimeCost: 0, signals: {}, spendPerEmployee: spe([80, 80, 60, 250, 60, 400, 60, 30, 300, 150]), integration: 'Move the account to contract pricing; staff keep ordering the usual way.' },
    packaging: { name: 'Packaging', include: true, savingsPct: 11, hours: 8, oneTimeCost: 0, signals: { ships: 1.5 }, spendPerEmployee: spe([900, 1200, 400, 30, 20, 20, 40, 300, 10, 200]), integration: 'Match each packaging spec and approve samples before the first order.' },
    mro: { name: 'MRO supplies', include: true, savingsPct: 10, hours: 8, oneTimeCost: 0, signals: {}, spendPerEmployee: spe([1200, 500, 200, 150, 600, 50, 1500, 700, 200, 250]), integration: 'Load contract pricing or a punchout catalogue into the purchasing system, site by site.' },
  },
  notes: [
    "Savings percentages are Rampart's published median savings per member, by category.",
    'Spend per employee, implementation hours and the hourly rate are planning assumptions. Replace them with real figures as you learn them.',
    "Rampart charges members nothing (vendors pay an admin fee), so the investment is the client's own staff time plus any one-time switching costs.",
  ],
};
export const TOP = ['title', 'hourlyRate', 'baseOnboardingHours', 'scenarios', 'headcountOverride', 'spendOverrides', 'categories', 'notes'];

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
export const payTxt = (p) => p == null ? 'n/a' : p < 1 ? Math.max(1, Math.round(p * 4.33)) + ' wk' : p.toFixed(1) + ' mo';

// A fact counts unless a rep rejected it.
const counts = (review, id) => !id || review[id] !== 'no';

export function calc(R, D) {
  const res = (D && D.result) || {}, rv = (D && D.review) || {};
  const ind = INDN[res.industryKey] ? res.industryKey : 'other';
  let emp = num(R.headcountOverride), empSrc = 'set in the rules';
  if (emp == null && res.employees && num(res.employees.number) != null && counts(rv, res.employees.factId)) {
    emp = num(res.employees.number); empSrc = 'from due diligence' + (res.employees.factId ? ', fact ' + res.employees.factId : '');
  }
  const sig = {};
  for (const k in (res.signals || {})) { const s = res.signals[k]; if (s && s.present && counts(rv, s.factId)) sig[k] = 1; }
  const rate = num(R.hourlyRate) || 0, sc = R.scenarios || {};
  const rows = Object.entries(R.categories || {}).map(([k, c]) => {
    let m = 1; for (const s in (c.signals || {})) if (sig[s]) m *= num(c.signals[s]) || 1;
    const per = num(c.spendPerEmployee && c.spendPerEmployee[ind]) ?? num(c.spendPerEmployee && c.spendPerEmployee.other) ?? 0;
    const ov = num(R.spendOverrides && R.spendOverrides[k]);
    const spend = ov != null ? ov : (emp ? per * emp * m : 0);
    const inc = c.include !== false && spend > 0;
    const sav = inc ? spend * (num(c.savingsPct) || 0) / 100 : 0, hrs = inc ? num(c.hours) || 0 : 0, one = inc ? num(c.oneTimeCost) || 0 : 0;
    return { k, c, spend, inc, excluded: c.include === false, sav, hrs, one, inv: hrs * rate + one,
      basis: ov != null ? 'Given by client' : emp ? 'Estimated' + (m !== 1 ? ', signals ×' + (+m.toFixed(2)) : '') : 'No basis yet' };
  }).sort((a, b) => b.sav - a.sav);
  const base = rows.some((r) => r.inc) ? (num(R.baseOnboardingHours) || 0) : 0, med = rows.reduce((s, r) => s + r.sav, 0);
  const exp = med * (num(sc.expected) ?? 1), cons = med * (num(sc.conservative) ?? 0.5), str = med * (num(sc.stretch) ?? 1.25);
  const hours = base + rows.reduce((s, r) => s + r.hrs, 0), one = rows.reduce((s, r) => s + r.one, 0), invest = hours * rate + one;
  return { ind, emp, empSrc, sig, rows, exp, cons, str, hours, one, invest, rate, base, pay: exp > 0 ? invest / (exp / 12) : null };
}

const FIELD = { savingsPct: 'savings %', include: 'included', hours: 'client hours', oneTimeCost: 'one-time cost', integration: 'integration note', name: 'name' };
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
  return ({ hourlyRate: 'Hourly cost of client staff', baseOnboardingHours: 'Base onboarding hours', headcountOverride: 'Headcount', title: 'Rulebook title', notes: 'Note added' })[p[0]] || path;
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
  if (p[0] === 'headcountOverride' || p[0] === 'spendOverrides') { if (v === null) return null; const n = num(v); return n != null && n >= 0 ? n : undefined; }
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

export function proposal({ client, version, K, dd, wf, date }) {
  const R = version.rules, res = dd && dd.result, rv = (dd && dd.review) || {}, ver = (dd && dd.verification) || {}, W = wf && wf.result;
  const L = [`# Rampart Purchasing savings proposal: ${client.name}`, '', `Prepared ${date}. Rules version v${version.n}.`, '', '## Summary', '',
    `- Expected savings: ${full(K.exp)} a year (conservative ${full(K.cons)}, stretch ${full(K.str)}).`,
    `- One-time investment: ${full(K.invest)}, made up of ${K.hours} hours of your team's time at ${full(K.rate)} an hour and ${full(K.one)} of switching costs.`,
    "- Rampart's fee: $0. Vendors pay Rampart an admin fee on what members buy. No minimum spend and no exclusivity.",
    `- Payback: ${payTxt(K.pay)}.`, '', '## Savings by category', '',
    '| Category | Annual spend | Basis | Savings % | Savings per year |', '|---|---|---|---|---|'];
  K.rows.filter((r) => r.inc).forEach((r) => L.push(`| ${r.c.name} | ${full(r.spend)} | ${r.basis} | ${num(r.c.savingsPct)}% | ${full(r.sav)} |`));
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
