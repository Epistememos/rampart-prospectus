import { INDN, SIGN, DEFAULT_RULES, calc, explain, spendHow, label, fmtv, num, money, full, payTxt, payExact, validRules, proposal } from './shared.js';

const $ = (i) => document.getElementById(i);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const date = (t) => t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const link = (u, t) => /^https?:\/\//i.test(String(u || '')) ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t || u)}</a>` : esc(t || u || '');
const slug = (s) => String(s || 'prospect').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'prospect';

const st = { me: null, clients: [], cid: null, data: null, team: null, set: null, view: 'ws', tab: localStorage.getItem('dd-tab') || 'dd', pending: null, bpending: null, polls: {} };

/* ---------- api ---------- */
async function api(path, opts = {}) {
  const res = await fetch('/api' + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers: opts.body ? { 'content-type': 'application/json' } : {}, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/login') { showLogin(); throw new Error('Sign in first.'); }
  if (!res.ok) throw new Error(j.error || 'Request failed.');
  return j;
}
let tt; function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2600); }
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { toast('Copy was blocked. Select the text and copy it.'); } }
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
function labelCells() { for (const c of document.querySelectorAll('.stack td:not([data-l])')) { let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan; c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || ''; } }

/* ---------- sign-in ---------- */
function showLogin() { $('login').hidden = false; $('shell').hidden = true; $('l-name').focus(); }
async function boot() {
  const { user } = await api('/me');
  if (!user) return showLogin();
  st.me = user; $('login').hidden = true; $('shell').hidden = false;
  $('who').textContent = user.name + (user.role === 'admin' ? ' · admin' : '');
  $('logout').hidden = user.name === 'Local user';
  await Promise.all([loadClients(), loadTeam(), loadSettings().catch((e) => toast(e.message))]);
  route();
}
$('loginf').addEventListener('submit', async (e) => {
  e.preventDefault(); $('l-err').textContent = '';
  try { await api('/login', { body: { name: $('l-name').value, password: $('l-pass').value } }); $('l-pass').value = ''; boot(); }
  catch (err) { $('l-err').textContent = err.message; }
});
$('logout').addEventListener('click', async () => { await api('/logout', { body: {} }); location.reload(); });

/* ---------- data ---------- */
async function loadClients() { st.clients = await api('/clients'); renderList(); }
async function loadTeam() { st.team = await api('/team-rulebook'); renderRules(); }
async function loadClient(id) {
  try { st.data = await api('/clients/' + id); }
  catch (e) { if (id === st.cid) { st.data = null; toast(e.message); } }
  if (id !== st.cid) return;
  for (const j of (st.data && st.data.jobs) || []) if (j.status === 'running') watch(j);
  renderWS();
}
async function loadSettings() { st.set = await api('/settings'); renderSettings(); renderLimits(); }
async function loadCosts() { st.costs = await api('/costs'); renderCosts(); }
function route() {
  const page = { '#settings': 'settings', '#costs': 'costs' }[location.hash];
  st.view = page || 'ws';
  $('nav-set').setAttribute('aria-current', st.view === 'settings' ? 'page' : 'false');
  $('nav-costs').setAttribute('aria-current', st.view === 'costs' ? 'page' : 'false');
  if (page) { renderWS(); renderList(); (page === 'settings' ? loadSettings() : loadCosts()).catch((e) => toast(e.message)); scrollTo(0, 0); return; }
  const m = location.hash.match(/^#c-([a-z0-9]+)$/);
  if (m) { if (m[1] !== st.cid) { st.cid = m[1]; st.data = null; st.pending = null; renderWS(); loadClient(m[1]); } else renderWS(); renderList(); }
  else if (st.clients.length) location.hash = 'c-' + st.clients[0].id;
  else { st.cid = null; st.data = null; renderWS(); }
}
addEventListener('hashchange', route);
addEventListener('focus', () => { if (st.me) { loadClients(); if (st.cid) loadClient(st.cid); if (st.view === 'costs') loadCosts().catch(() => {}); } });

function watch(job) {
  const key = job.kind;
  if (st.polls[key] && st.polls[key].id === job.id) return;
  st.polls[key] = { id: job.id, clientId: job.clientId, job };
  renderJobs();
  const tick = async () => {
    const p = st.polls[key]; if (!p || p.id !== job.id) return;
    try { p.job = await api('/jobs/' + job.id); } catch { p.job = { ...p.job, status: 'error', error: 'Lost track of this job. Reload to check.' }; }
    renderJobs();
    if (p.job.status === 'running') setTimeout(tick, 2000);
    else {
      delete st.polls[key];
      if (p.job.status === 'done') { toast(key === 'dd' ? 'Research finished' : 'Workflow ready'); loadClients(); }
      // Reload even after a failed or stopped run: its tokens still count toward the prospect's API cost.
      if (p.clientId === st.cid) loadClient(st.cid);
      if (st.view === 'costs') loadCosts().catch(() => {});
      const s = $(key + '-status'); if (s && p.clientId === st.cid) s.textContent = p.job.status === 'done' ? 'Done.' : p.job.error || '';
      renderJobs(true);
    }
  };
  setTimeout(tick, 1500);
}
function renderJobs(keep) {
  for (const key of ['dd', 'wf']) {
    const p = st.polls[key], mine = p && p.clientId === st.cid, running = mine && p.job.status === 'running';
    $(key + '-run').disabled = running; $(key + '-stop').hidden = !running;
    if (running) {
      const last = p.job.progress[p.job.progress.length - 1];
      const secs = Math.round((Date.now() - p.job.startedAt) / 1000);
      $(key + '-status').textContent = `${p.job.user} started this ${secs}s ago. ${last ? last.text : ''}`;
    }
    if (key === 'dd') {
      const log = $('dd-log');
      log.hidden = !running;
      if (running) { log.textContent = p.job.progress.map((x) => x.text).join('\n'); log.scrollTop = log.scrollHeight; }
    }
    if (!running && !keep && !mine) $(key + '-status').textContent = '';
  }
}

/* ---------- rendering ---------- */
function activeVersion() { const d = st.data; return d && (d.versions.find((v) => v.n === d.client.activeN) || d.versions[d.versions.length - 1]); }
function renderList() {
  const q = $('q').value.trim().toLowerCase();
  const L = st.clients.filter((c) => !q || c.name.toLowerCase().includes(q));
  $('clist').innerHTML = L.map((c) => `<li><button data-open="${esc(c.id)}" aria-current="${c.id === st.cid && st.view === 'ws'}">${esc(c.name)}<small>${esc(c.website || 'No website')} · ${c.researchedAt ? 'researched ' + esc(date(c.researchedAt)) : 'not researched yet'}</small></button></li>`).join('')
    || `<li class="note">${st.clients.length ? 'No match.' : 'No prospects yet. Add one above.'}</li>`;
}
function renderWS() {
  const d = st.data;
  $('settings').hidden = st.view !== 'settings'; $('costs').hidden = st.view !== 'costs';
  if (st.view !== 'ws') { $('empty').hidden = true; $('ws').hidden = true; return; }
  $('empty').hidden = !!st.cid; $('ws').hidden = !st.cid;
  if (!st.cid) return;
  if (!d) { $('w-name').textContent = 'Loading…'; $('w-figs').innerHTML = ''; return; }
  const c = d.client, V = activeVersion(), R = V.rules, K = calc(R, d.dd), res = d.dd && d.dd.result;
  $('w-name').textContent = c.name;
  $('w-meta').innerHTML = [c.website ? link('https://' + c.website, c.website) : '', res ? `Research from ${esc(date(d.dd.ranAt))} by ${esc(d.dd.ranBy || '')}` : 'No research yet', `Rules v${V.n} of ${d.versions.length}`, c.apiCost > 0 ? `API cost so far ${esc(usd2(c.apiCost))}` : ''].filter(Boolean).join(' · ');
  const facts = (res && res.facts) || [], rv = (d.dd && d.dd.review) || {}, ver = (d.dd && d.dd.verification) || {};
  const confirmed = facts.filter((f) => ver[f.id] && ver[f.id].status === 'quote_found').length;
  // The money figures open their justification on the Savings tab.
  const has = K.exp > 0;
  $('w-figs').innerHTML = [[money(K.exp), 'expected savings a year', 'sav', 1], [money(K.cons) + ' to ' + money(K.str), 'conservative to stretch', 'sav'], [money(K.invest), 'one-time client investment', 'inv'], [payTxt(K.pay), 'payback', 'pay'], [`${confirmed} of ${facts.length}`, 'facts with quote confirmed on the page', null]]
    .map(([v, l, why, h]) => why && has
      ? `<button type="button" class="fig" data-why="${why}"><b${h ? ' class="hot"' : ''}>${esc(v)}</b><span>${l}<i>How it's worked out</i></span></button>`
      : `<div class="fig"><b${h ? ' class="hot"' : ''}>${esc(v)}</b><span>${l}</span></div>`).join('');
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === st.tab));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.id === 't-' + st.tab));
  renderDD(); renderMoney(R, K, explain({ K, R, dd: d.dd, n: V.n })); renderWF(); renderRules(); $('p-out').textContent = proposal({ client: c, version: V, K, dd: d.dd, wf: d.wf, date: date(Date.now()) });
  renderJobs(true); labelCells();
}
const VER = {
  quote_found: ['ok', 'Quote found on the page'], quote_close: ['', 'Close match on the page'], quote_missing: ['warn', 'Quote not on the page'],
  unreachable: ['warn', 'Page could not be opened'], not_checked: ['', 'Not a web page, check by hand'], no_quote: ['warn', 'No quote given'], no_source: ['warn', 'No source link'],
};
function renderDD() {
  const D = st.data.dd, res = D && D.result;
  if (!res) { $('dd-out').innerHTML = '<div class="panel">No research yet. Run due diligence to search the web for headcount, sites, fleet, shipping, current vendors, ownership and recent news. It usually takes two to four minutes.</div>'; return; }
  const rv = D.review || {}, ver = D.verification || {}, src = D.sources || [], co = res.company || {};
  const factRef = (id) => id && (res.facts || []).some((x) => x.id === id) ? ` <small class="note">fact ${esc(id)}${rv[id] === 'no' ? ', rejected' : ''}</small>` : '';
  const met = [['Headcount', res.employees], ['Sites', res.locations], ['Fleet vehicles', res.fleetVehicles], ['Revenue (USD)', res.revenueUSD]].map(([l, m]) => {
    const n = m && num(m.number);
    return `<div class="fig"><b>${n != null ? esc(l.startsWith('Rev') ? money(n) : n.toLocaleString('en-US')) : 'Not found'}</b><span>${l}${m && m.factId ? ', fact ' + esc(m.factId) : ''}</span></div>`;
  }).join('');
  const sigs = Object.keys(SIGN).map((k) => { const s = res.signals && res.signals[k]; const on = s && s.present && rv[s.factId] !== 'no'; return `<span class="chip${on ? ' on' : ''}">${esc(SIGN[k])}${on && s.factId ? ' · ' + esc(s.factId) : ''}</span>`; }).join('');
  const rows = (res.facts || []).map((f) => {
    const v = ver[f.id] || {}, s = VER[v.status] || ['', 'Not checked'], r = rv[f.id];
    return `<tr><td><b>${esc(f.id)}</b></td><td>${esc(f.label)}<small>${esc(f.topic || '')}${f.as_of ? ' · as of ' + esc(f.as_of) : ''}</small></td><td>${esc(f.value)}${f.quote ? `<small>“${esc(f.quote)}”</small>` : ''}</td>
      <td>${link(f.source_url, f.source_title || f.source_url)}<br><span class="chip ${s[0]}" title="${esc(v.detail || '')}">${s[1]}</span>${v.inSearch ? '<span class="chip">In search results</span>' : ''}<span class="chip">${esc(f.confidence || '')} confidence</span></td>
      <td><div class="btns" style="margin:0"><button class="${r === 'ok' ? 'pri' : 'q'}" data-rev="${esc(f.id)}" data-v="ok" aria-pressed="${r === 'ok'}">${r === 'ok' ? 'Checked' : 'Mark checked'}</button><button class="${r === 'no' ? 'pri' : 'q'}" data-rev="${esc(f.id)}" data-v="no" aria-pressed="${r === 'no'}">${r === 'no' ? 'Rejected' : 'Reject'}</button></div></td></tr>`;
  }).join('');
  $('dd-out').innerHTML = `<div class="panel"><b>${esc(co.name || st.data.client.name)}</b>${co.hq ? ' · ' + esc(co.hq) : ''} · ${esc(INDN[res.industryKey] || 'Industry unclear')}<p>${esc(co.description || '')}</p></div>
    ${usageLine(D.usage)}
    <div class="figs">${met}</div><h3>Buying signals</h3><div>${sigs}</div>
    <h3>Facts and sources</h3>
    <p class="note">The server opened each source page and searched it for the quote. "Quote not on the page" can mean the page changed, loads its text with JavaScript, or the fact is wrong: check it before you rely on it.</p>
    <table class="stack"><thead><tr><th>Id</th><th>Fact</th><th>Value and quote</th><th>Source</th><th>Your check</th></tr></thead><tbody>${rows || '<tr><td colspan="5">No facts came back.</td></tr>'}</tbody></table>
    <div class="split"><div>
      <h3>Current vendors spotted</h3>${(res.vendors || []).length ? '<ul>' + res.vendors.map((v) => `<li>${esc(v.vendor)} <small class="note">${esc(v.category)}</small>${factRef(v.factId)}</li>`).join('') + '</ul>' : '<p class="note">None found.</p>'}
      <h3>Named leaders</h3>${(res.people || []).length ? '<ul>' + res.people.map((p) => `<li>${esc(p.name)}, ${esc(p.title)}${factRef(p.factId)}</li>`).join('') + '</ul>' : '<p class="note">None found.</p>'}
    </div><div>
      <h3>Could not verify</h3>${(res.gaps || []).length ? '<ul>' + res.gaps.map((g) => `<li>${esc(g)}</li>`).join('') + '</ul>' : '<p class="note">Nothing listed.</p>'}
      <details><summary>All ${src.length} pages the research looked at</summary><ul>${src.map((s) => `<li>${link(s.url, s.title || s.url)} <small class="note">${esc(s.via || '')}</small></li>`).join('')}</ul></details>
    </div></div>`;
}
/* ---------- justifications: where each headline figure comes from ---------- */
const REVIEW = { ok: ['ok', 'Checked by your team'], no: ['warn', 'Rejected'] };
// A research fact as evidence: its quote, source link and how far it was verified.
function cite(f) {
  if (!f) return '<span class="note">no fact recorded</span>';
  const v = VER[f.verified] || ['', 'Not checked'], r = REVIEW[f.review];
  return `<span class="cite">fact ${esc(f.id)}${f.quote ? ` · “${esc(f.quote)}”` : ` · ${esc(f.value)}`} · ${link(f.url, f.title || f.url)}${f.asOf ? ` · as of ${esc(f.asOf)}` : ''}
    <span class="chip ${v[0]}">${esc(v[1])}</span>${r ? `<span class="chip ${r[0]}">${r[1]}</span>` : ''}</span>`;
}
// Where a rule value came from: the standard rulebook, or a change in this client's rules.
const origin = (std, stdText, n) => std ? `<small>${esc(stdText)}</small>` : `<small class="chg">changed in rules v${esc(n)}</small>`;
function whyCard(id, title, value, sub, body) {
  return `<section class="why" id="why-${id}"><div class="why-hd"><span class="eb">${esc(title)}</span><b>${esc(value)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>${body}</section>`;
}
function renderMoney(R, K, E) {
  const mx = Math.max(1, ...K.rows.map((r) => r.sav)), n = E.n;
  if (!E.lines.length) {
    $('m-out').innerHTML = '<div class="panel">No headcount or actual spend yet, so there are no figures to justify. Run due diligence, or tell the rules the headcount or real spend figures on the Savings rules tab.</div>';
    return;
  }
  // Expected savings
  const uses = (by) => E.lines.some((l) => l.by === by);
  const count = (label, c, unit) => c ? `<li><b>${esc(label)} ${esc(c.value.toLocaleString('en-US'))}</b>${c.fromRules ? ` · <small class="chg">set in rules v${esc(n)}</small>` : ` · found by the research: ${cite(c.fact)}`}</li>` : '';
  const indText = E.industrySrc === 'rules' ? `<small class="chg">set in rules v${esc(n)}</small>` : E.industrySrc === 'research' ? 'classified by the research'
    : 'the research could not place it, so general figures are used. If you know the industry, set it on the Savings rules tab ("this is a retailer")';
  const inputs = [
    uses('employees') ? count('Headcount', E.headcount) : '',
    uses('vehicles') ? count('Fleet vehicles', E.vehicles) : '',
    uses('sites') || E.siteHours ? count('Sites', E.sites) : '',
    uses('employees') ? `<li><b>Industry: ${esc(E.industry)}</b> · ${indText}. It sets the spend per employee in each category.</li>` : '',
    ...E.signals.map((s) => `<li><b>${esc(s.name)}</b> · ${s.used ? 'raises the per-employee estimate in the categories it affects' : 'found, but no estimate uses it'}: ${cite(s.fact)}</li>`),
  ].join('');
  const stdText = (l) => l.by === 'vehicles' ? 'standard spend per vehicle' : l.by === 'sites' ? 'standard spend per site'
    : E.industry === 'Other' ? 'standard figure, all industries' : `standard figure for ${E.industry}`;
  const FALLBACK = { vehicles: 'fleet size unknown, so estimated from headcount', sites: 'number of sites unknown, so estimated from headcount' };
  // Claude's independent estimate, as a sanity check on the formula.
  const claudeCell = (l) => {
    const c = l.claude;
    if (!c) return `<td class="ce"><small>${E.hasEstimates ? 'no estimate' : 'run research again'}</small></td>`;
    const r = c.ratio, gap = !c.gap ? '' : c.none ? '<span class="chip warn">Claude: does not apply</span>'
      : `<span class="chip warn">${r > 1 ? (+r.toFixed(1)) + '× higher' : (+(1 / r).toFixed(1)) + '× lower'}: check</span>`;
    return `<td class="ce"><b>${full(c.usd)}</b>${gap}<small title="${esc(c.basis)}">${esc(c.basis)}${c.facts.length ? ' (fact ' + c.facts.map((f) => esc(f.id)).join(', ') + ')' : ''}</small></td>`;
  };
  const rows = E.lines.map((l) => `<tr${l.claude && l.claude.gap ? ' class="gap"' : ''}><td>${esc(l.name)}</td><td class="num">${full(l.spend)}</td>
    <td>${esc(spendHow(E, l))}${l.given ? `<small class="chg">set in rules v${esc(n)}</small>` : origin(l.rateStd, stdText(l), n)}${l.fallback ? `<small>${esc(FALLBACK[l.fallback] || '')}</small>` : ''}</td>
    ${claudeCell(l)}
    <td class="num">${esc(l.pct)}%${origin(l.pctStd, "Rampart's median savings", n)}</td><td class="num"><b>${full(l.sav)}</b></td></tr>`).join('');
  const gaps = E.lines.filter((l) => l.claude && l.claude.gap).length;
  const f = E.factors;
  const sav = whyCard('sav', 'Expected savings', full(E.exp), 'a year', `
    <p class="why-f">For each category: <b>annual spend × savings %</b>. Added up over ${E.lines.length} categor${E.lines.length === 1 ? 'y' : 'ies'} = ${full(E.total)}${f.expected !== 1 ? `, × ${esc(f.expected)} for the expected case` : ''}.</p>
    ${inputs ? `<h4>Inputs</h4><ul class="why-in">${inputs}</ul>` : ''}
    ${gaps ? `<p class="gapnote"><b>${gaps} categor${gaps === 1 ? 'y' : 'ies'}</b> where Claude's own estimate is more than 3× off the formula. Check the inputs before you rely on ${gaps === 1 ? 'it' : 'them'}, and if you know the real spend, give it on the Savings rules tab.</p>` : ''}
    <div class="scroll"><table class="stack"><thead><tr><th>Category</th><th class="num">Annual spend</th><th>How the spend was set</th><th>Claude's estimate</th><th class="num">Savings %</th><th class="num">Savings a year</th></tr></thead><tbody>${rows}
    <tr class="tot"><td>Total</td><td></td><td></td><td></td><td></td><td class="num"><b>${full(E.total)}</b></td></tr></tbody></table></div>
    <p class="note">Claude's estimate is a cross-check made during the research from what it found about this company. It is not used in the totals.${E.hasEstimates ? '' : ' This research predates the cross-check: run due diligence again to get one.'}</p>
    <p class="note">Conservative case: ${full(E.total)} × ${esc(f.conservative)} = ${full(E.cons)}. Stretch case: × ${esc(f.stretch)} = ${full(E.str)}.${E.left.length ? ' Not counted: ' + esc(E.left.map((l) => l.name + (l.excluded ? ' (left out in the rules)' : l.zero ? ` (standard figure is $0 for ${E.industry})` : ' (no spend figure yet)')).join(', ')) + '.' : ''}</p>`);
  // One-time investment
  const hrsRows = [`<tr><td>Onboarding</td><td class="num">${esc(E.base)} h${origin(E.baseStd, 'standard figure', n)}</td><td class="num"></td></tr>`,
    E.siteHours ? `<tr><td>Rollout to ${esc(E.sites.value.toLocaleString('en-US'))} sites<small>${esc((E.sites.value - 1).toLocaleString('en-US'))} extra sites × ${esc(E.perSiteH)} h</small></td><td class="num">${esc(E.siteHours.toLocaleString('en-US'))} h${origin(E.perSiteHStd, 'standard hours per site', n)}</td><td class="num"></td></tr>` : '',
    ...E.lines.filter((l) => l.hrs || l.one).map((l) => `<tr><td>${esc(l.name)}</td><td class="num">${esc(l.hrs)} h${origin(l.hrsStd, 'standard figure', n)}</td><td class="num">${l.one ? full(l.one) + '<small>switching cost</small>' : ''}</td></tr>`)].join('');
  const inv = whyCard('inv', 'One-time client investment', full(E.invest), '', `
    <p class="why-f"><b>(onboarding hours + rollout hours per site + hours per category) × hourly rate + switching costs.</b> Rampart's own fee is $0: vendors pay Rampart an admin fee on what members buy.</p>
    <div class="scroll"><table class="stack"><thead><tr><th>Item</th><th class="num">Client staff hours</th><th class="num">One-time cost</th></tr></thead><tbody>${hrsRows}
    <tr class="tot"><td>Staff time</td><td class="num">${esc(E.hours.toLocaleString('en-US'))} h × ${full(E.rate)} an hour${origin(E.rateStd, 'standard hourly cost', n)}</td><td class="num">${full(E.hours * E.rate)}</td></tr>
    <tr><td>Switching costs</td><td></td><td class="num">${full(E.one)}</td></tr>
    <tr><td>Rampart's fee</td><td></td><td class="num">$0</td></tr>
    <tr class="tot"><td>Total</td><td></td><td class="num"><b>${full(E.invest)}</b></td></tr></tbody></table></div>
    <p class="note">Hours and the hourly rate are planning figures. Replace them with the client's real figures by writing an instruction on the Savings rules tab.</p>`);
  // Payback
  const consPay = E.cons > 0 ? E.invest / (E.cons / 12) : null;
  const pay = whyCard('pay', 'Payback', payTxt(E.pay), '', E.pay == null ? '<p class="why-f">No payback period until there are expected savings.</p>' : `
    <p class="why-f"><b>one-time investment ÷ expected savings a month</b></p>
    <p class="why-calc">${full(E.invest)} ÷ (${full(E.exp)} ÷ 12 = ${full(E.exp / 12)} a month) = ${esc(payExact(E.pay))}</p>
    ${consPay != null ? `<p class="note">At the conservative case (${full(E.cons)} a year), payback would be ${esc(payExact(consPay))}.</p>` : ''}`);
  $('m-out').innerHTML = `<p class="note">How each headline figure is worked out, and where every input comes from. The numbers are calculated in code from savings rules v${esc(n)}, never by the AI.</p>
    ${sav}${inv}${pay}
    <h3>Savings by category at a glance</h3>
    <div>${E.lines.map((l) => `<div class="row"><span>${esc(l.name)}</span><div class="bar"><span style="width:${l.sav / mx * 100}%"></span></div><span class="v">${money(l.sav)}</span></div>`).join('')}</div>`;
}
function renderWF() {
  const w = st.data.wf, W = w && w.result;
  if (!W) { $('wf-out').innerHTML = '<div class="panel">No workflow yet. Run due diligence first for a sharper plan, then build it.</div>'; return; }
  const ow = (o) => `<span class="chip${o === 'Rampart' ? ' on' : ''}">${esc(o || 'Both')}</span>`;
  $('wf-out').innerHTML = `<p class="note">Built ${esc(date(w.builtAt))} by ${esc(w.builtBy || '')} with rules v${esc(w.rulesN)}${w.rulesN !== st.data.client.activeN ? '. The rules have changed since; rebuild to match.' : ''}</p>
    <p style="font-size:17px">${esc(W.summary || '')}</p>
    ${(W.phases || []).map((ph) => `<div class="phase"><div class="when">${esc(ph.when || '')}</div><div><h3 style="margin-top:0">${esc(ph.name)}</h3>${(ph.steps || []).map((s) => `<div class="step">${ow(s.owner)}<b>${esc(s.title)}</b>${s.clientRole ? ` <span class="note">· ${esc(s.clientRole)}</span>` : ''}<div>${esc(s.detail || '')}</div></div>`).join('')}</div></div>`).join('')}
    <div class="split"><div><h3>Stakeholders</h3><ul>${(W.stakeholders || []).map((s) => `<li><b>${esc(s.role)}</b>${s.name ? ' (' + esc(s.name) + ')' : ''}: ${esc(s.why)}</li>`).join('')}</ul></div>
    <div><h3>Risks</h3><ul>${(W.risks || []).map((r) => `<li><b>${esc(r.risk)}</b> ${esc(r.mitigation)}</li>`).join('')}</ul></div></div>
    ${W.firstEmail ? `<h3>First email</h3><pre>${esc(W.firstEmail)}</pre><button id="wf-copy">Copy email</button>` : ''}`;
}
// What a category's spend is estimated from, as rulesTable shows it. Rules saved
// before drivers existed use the standard rulebook's driver and rates.
function driverText(k, c) {
  const d = DEFAULT_RULES.categories[k] || {}, driver = c.driver || d.driver || 'employees';
  if (driver === 'vehicles') return `${full(num(c.perVehicle) ?? num(d.perVehicle) ?? 0)} per vehicle`;
  if (driver === 'sites') return `${full(num(c.perSite) ?? num(d.perSite) ?? 0)} per site`;
  return 'per employee, by industry';
}
function rulesTable(R) {
  const cnt = (v, unit) => num(v) != null ? `${esc(num(v).toLocaleString('en-US'))} ${unit} (set in the rules)` : 'from due diligence';
  return `<table class="stack"><thead><tr><th>Category</th><th>In</th><th class="num">Savings %</th><th>Spend estimated</th><th class="num">Actual spend</th><th class="num">Hours</th><th class="num">One-time</th></tr></thead><tbody>${Object.entries(R.categories || {}).map(([k, c]) => `<tr><td>${esc(c.name)}<small>${esc(c.integration || '')}</small></td><td>${c.include === false ? 'No' : 'Yes'}</td><td class="num">${esc(num(c.savingsPct))}%</td><td>${esc(driverText(k, c))}</td><td class="num">${R.spendOverrides && num(R.spendOverrides[k]) != null ? full(num(R.spendOverrides[k])) : 'estimate'}</td><td class="num">${esc(num(c.hours) ?? 0)}</td><td class="num">${full(num(c.oneTimeCost) || 0)}</td></tr>`).join('')}</tbody></table>
    <div class="panel"><ul><li>Hourly cost of client staff: ${full(num(R.hourlyRate) || 0)}</li><li>Base onboarding hours: ${esc(num(R.baseOnboardingHours) ?? 0)}, plus ${esc(num(R.onboardingHoursPerSite) ?? DEFAULT_RULES.onboardingHoursPerSite)} per extra site</li>
      <li>Headcount: ${cnt(R.headcountOverride, 'employees')}</li><li>Sites: ${cnt(R.sitesOverride, 'sites')}</li><li>Fleet vehicles: ${cnt(R.vehiclesOverride, 'vehicles')}</li>
      <li>Industry: ${INDN[R.industryOverride] ? esc(INDN[R.industryOverride]) + ' (set in the rules)' : 'from due diligence'}</li><li>Scenarios: conservative ${esc(num(R.scenarios && R.scenarios.conservative) ?? '')}, expected ${esc(num(R.scenarios && R.scenarios.expected) ?? '')}, stretch ${esc(num(R.scenarios && R.scenarios.stretch) ?? '')}</li></ul>${(R.notes || []).length ? '<h3>Notes</h3><ul>' + R.notes.map((n) => `<li>${esc(n)}</li>`).join('') + '</ul>' : ''}</div>`;
}
function pendingHTML(P, scope) {
  return `<div class="panel pend"><h3 style="margin-top:0">Proposed change</h3><p>${esc(P.summary || '')}</p>
    ${P.diff.length ? `<div class="scroll"><table class="diff"><thead><tr><th>Setting</th><th>Before</th><th>After</th></tr></thead><tbody>${P.diff.map((d) => `<tr><td>${esc(label(d.path, P.next))}${d.why ? `<small>${esc(d.why)}</small>` : ''}</td><td>${esc(fmtv(d.from))}</td><td>${esc(fmtv(d.to))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">No edits were proposed.</p>'}
    ${P.errs.length ? '<ul>' + P.errs.map((e) => `<li class="note">${esc(e)}</li>`).join('') + '</ul>' : ''}
    ${(P.questions || []).length ? '<h3>Questions</h3><ul>' + P.questions.map((q) => `<li>${esc(q)}</li>`).join('') + '</ul>' : ''}
    <div class="btns"><button class="pri" data-save="${scope}" ${P.diff.length ? '' : 'disabled'}>${scope === 'base' ? 'Save to team rulebook' : 'Save as new version'}</button><button class="q" data-discard="${scope}">Discard</button></div></div>`;
}
function renderRules() {
  const admin = st.me && st.me.role === 'admin';
  if (st.team) {
    const T = st.team.current;
    $('b-who').textContent = (T.n ? `Version ${T.n}, changed ${date(T.createdAt)} by ${T.createdBy || ''}: ${T.summary}` : 'Using the built-in standard rulebook.') + ' Changes apply to prospects added afterwards.' + (admin ? '' : ' Only admins can change it.');
    $('b-view').innerHTML = rulesTable(T.rules);
    $('b-hist').innerHTML = st.team.history.length ? '<h3>Team rulebook history</h3>' + st.team.history.map((h) => `<div class="ver"><b>Version ${h.n}</b> <span class="note">${esc(date(h.createdAt))} · ${esc(h.createdBy || '')}</span><q>${esc(h.instruction || '')}</q><span class="note">${esc(h.summary || '')}</span></div>`).join('') : '';
  }
  $('b-edit').hidden = !admin;
  $('b-pending').innerHTML = st.bpending ? pendingHTML(st.bpending, 'base') : '';
  if (!st.data) return;
  const V = activeVersion();
  $('r-title').textContent = 'Rules in use: v' + V.n;
  $('r-view').innerHTML = rulesTable(V.rules);
  const ta = $('r-json');
  if (document.activeElement !== ta && ta.dataset.key !== st.cid + ':' + V.n) { ta.value = JSON.stringify(V.rules, null, 2); ta.dataset.key = st.cid + ':' + V.n; }
  $('r-pending').innerHTML = st.pending ? pendingHTML(st.pending, 'client') : '';
  $('r-hist').innerHTML = st.data.versions.slice().reverse().map((v) => `<div class="ver"><b>v${v.n}</b> <span class="note">${esc(date(v.createdAt))} · ${esc(v.createdBy || '')}</span> ${v.n === st.data.client.activeN ? '<span class="chip on">In use</span>' : `<button class="q" data-usev="${v.n}">Use this version</button>`}<q>${esc(v.instruction || '')}</q><span class="note">${esc(v.summary || '')}</span></div>`).join('');
}

/* ---------- settings: models and research limits ---------- */
const mdl = (id) => st.set && st.set.models.find((m) => m.id === id);
const mname = (id) => (mdl(id) || {}).name || id || 'the default model';
const usd = (n) => '$' + (n < 1 ? n.toFixed(2) : String(n));
const tok = (n) => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n || 0);
function usageLine(U) {
  if (!U) return '';
  // Runs saved since the cost log was added carry the server's cost; older ones are estimated here.
  const m = mdl(U.model), fee = (st.set && st.set.searchFee) || 0.01;
  const cost = U.cost != null ? U.cost : m ? (U.input_tokens * m.input + U.output_tokens * m.output) / 1e6 + (U.web_search_requests || 0) * fee : null;
  const cap = U.max_searches ? ` of ${U.max_searches}` : '';
  return `<p class="note">This run: ${esc(mname(U.model))} · ${esc(U.web_search_requests || 0)}${esc(cap)} searches · ${esc(U.web_fetch_requests || 0)} pages fetched · ${esc(tok(U.input_tokens))} input and ${esc(tok(U.output_tokens))} output tokens${cost != null ? ` · about ${esc('$' + cost.toFixed(2))}${U.costEstimated ? ' (estimated from totals)' : ''}` : ''}</p>`;
}
function renderLimits() {
  if (!st.set) return;
  const s = st.set.settings, link = st.set.canEdit ? ' <a href="#settings">Change</a>.' : '';
  $('dd-limits').innerHTML = `Uses ${esc(mname(s.researchModel))} with up to ${esc(s.maxSearches)} web searches and ${esc(s.maxFetches)} page fetches.${link}`;
  $('wf-limits').innerHTML = `Uses ${esc(mname(s.writingModel))}.${link}`;
}
function modelOptions(cur) {
  const M = st.set.models;
  const extra = mdl(cur) ? '' : `<option value="${esc(cur)}">${esc(cur)} (set by CLAUDE_MODEL)</option>`;
  return extra + M.map((m) => `<option value="${esc(m.id)}"${m.available === false && m.id !== cur ? ' disabled' : ''}>${esc(m.name)} · ${esc(usd(m.input))} / ${esc(usd(m.output))}${m.available === false ? ' · not available to this API key' : ''}</option>`).join('');
}
function settingsNotes() {
  const S = st.set, fee = S.searchFee;
  for (const k of ['rm', 'wm']) { const m = mdl($('s-' + k).value); $('s-' + k + '-note').textContent = m ? m.note : 'Not in the app\'s model list. It may not support everything the app sends.'; }
  const ms = Number($('s-ms').value), mf = Number($('s-mf').value), L = S.limits;
  $('s-ms-note').textContent = `${L.searches.min} to ${L.searches.max}. At most ${Number.isFinite(ms) ? '$' + (ms * fee).toFixed(2) : '?'} in search fees per run, on top of tokens. Search results are billed as input tokens, so fewer searches also means fewer tokens.`;
  $('s-mf-note').textContent = `${L.fetches.min} to ${L.fetches.max}. No fee per fetch, but each page's text is billed as input tokens.${mf === 0 ? ' With 0, Claude quotes from search results only, and fewer quotes may be confirmed on the page.' : ''}`;
}
function renderSettings() {
  const S = st.set; if (!S) return;
  const s = S.settings, form = $('setf');
  if (!form.contains(document.activeElement) || !form.dataset.ready) {
    $('s-rm').innerHTML = modelOptions(s.researchModel); $('s-rm').value = s.researchModel;
    $('s-wm').innerHTML = modelOptions(s.writingModel); $('s-wm').value = s.writingModel;
    Object.assign($('s-ms'), { min: S.limits.searches.min, max: S.limits.searches.max, value: s.maxSearches });
    Object.assign($('s-mf'), { min: S.limits.fetches.min, max: S.limits.fetches.max, value: s.maxFetches });
    form.dataset.ready = 1;
  }
  for (const el of form.querySelectorAll('select,input,button')) el.disabled = !S.canEdit;
  settingsNotes();
  $('s-who').textContent = (s.updatedBy ? `Last changed ${date(s.updatedAt)} by ${s.updatedBy}.` : 'Using the defaults.') + (S.canEdit ? '' : ' Only admins can change these.')
    + (S.models.some((m) => m.available !== null) ? '' : ' Could not check which models this API key can use.');
  $('s-prices').innerHTML = `<table class="stack"><thead><tr><th>Model</th><th class="num">Input</th><th class="num">Output</th><th>Notes</th><th>This API key</th></tr></thead><tbody>${S.models.map((m) => `<tr><td><b>${esc(m.name)}</b><small>${esc(m.id)}</small></td><td class="num">${esc(usd(m.input))}</td><td class="num">${esc(usd(m.output))}</td><td>${esc(m.note)}</td><td>${m.available === true ? '<span class="chip ok">Available</span>' : m.available === false ? '<span class="chip warn">Not available</span>' : '<span class="chip">Unknown</span>'}</td></tr>`).join('')}</tbody></table>`;
  labelCells();
}
$('setf').addEventListener('input', () => st.set && settingsNotes());
$('setf').addEventListener('submit', async (e) => {
  e.preventDefault(); const b = $('s-save'); b.disabled = true; $('s-status').textContent = '';
  try {
    st.set.settings = await api('/settings', { body: { researchModel: $('s-rm').value, writingModel: $('s-wm').value, maxSearches: Number($('s-ms').value), maxFetches: Number($('s-mf').value) } });
    delete $('setf').dataset.ready; renderSettings(); renderLimits(); toast('Settings saved');
  } catch (err) { $('s-status').textContent = err.message; }
  b.disabled = !st.set.canEdit;
});

/* ---------- API costs ---------- */
const usd2 = (n) => n == null ? '–' : '$' + (n > 0 && n < 0.01 ? n.toFixed(4) : n.toFixed(2));
const when = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const KIND = { research: 'Due diligence', workflow: 'Integration workflow', rules: 'Rule draft', 'team-rules': 'Team rulebook draft' };
const STATUS = { stopped: 'Stopped', error: 'Failed' };
function renderCosts() {
  const C = st.costs; if (!C) return;
  $('c-figs').innerHTML = [
    [usd2(C.month), 'this month', 1],
    [usd2(C.all), `all time, ${C.count} call${C.count === 1 ? '' : 's'}`],
    [C.researchCount ? usd2(C.researchAvg) : '–', C.researchCount ? `average research run, over ${C.researchCount}` : 'average research run'],
  ].map(([v, l, h]) => `<div class="fig"><b${h ? ' class="hot"' : ''}>${esc(v)}</b><span>${esc(l)}</span></div>`).join('');
  const known = new Set(st.clients.map((c) => c.id));
  const rows = C.calls.map((k) => `<tr>
    <td>${esc(when(k.at))}</td>
    <td>${k.clientId && known.has(k.clientId) ? `<a href="#c-${esc(k.clientId)}">${esc(k.clientName)}</a>` : esc(k.clientName || '')}</td>
    <td>${esc(KIND[k.kind] || k.kind)}${STATUS[k.status] ? ` <span class="chip warn">${STATUS[k.status]}</span>` : ''}</td>
    <td>${esc(mname(k.model))}</td>
    <td class="num">${k.kind === 'research' ? `${esc(k.searches)} / ${esc(k.fetches)}` : '–'}</td>
    <td class="num">${esc(tok(k.inputTokens + k.cacheRead + k.cacheWrite))} / ${esc(tok(k.outputTokens))}</td>
    <td class="num"><b>${k.estimated && k.cost != null ? '≈ ' : ''}${esc(usd2(k.cost))}</b></td>
    <td>${esc(k.user || '')}</td></tr>`).join('');
  $('c-list').innerHTML = C.calls.length
    ? `<div class="scroll"><table class="stack costs"><thead><tr><th>When</th><th>Prospect</th><th>Action</th><th>Model</th><th class="num">Searches / pages</th><th class="num">Tokens in / out</th><th class="num">Cost</th><th>By</th></tr></thead><tbody>${rows}</tbody></table></div>
       ${C.calls.some((k) => k.estimated) ? '<p class="note">≈ Estimated from a run\'s totals: these runs happened before the cost log, so their cost could not be worked out request by request. For Claude Haiku 5.5, this assumes the higher price for long requests, so the real cost may be lower.</p>' : ''}
       ${C.unpriced ? `<p class="note">${C.unpriced} call${C.unpriced === 1 ? '' : 's'} used a model with no known price and ${C.unpriced === 1 ? 'is' : 'are'} not in the totals.</p>` : ''}
       ${C.calls.length < C.count ? `<p class="note">Showing the latest ${C.calls.length} of ${C.count} calls. The totals include all of them.</p>` : ''}`
    : '<div class="panel">No Claude calls yet. Costs appear here after the first research run, workflow or rule draft.</div>';
  labelCells();
}
function costsCsv() {
  const q = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const head = ['time', 'prospect', 'action', 'status', 'model', 'searches', 'page_fetches', 'input_tokens', 'output_tokens', 'cache_read_tokens', 'cache_write_tokens', 'cost_usd', 'user'];
  const lines = st.costs.calls.map((k) => [new Date(k.at).toISOString(), k.clientName, KIND[k.kind] || k.kind, k.status, k.model, k.searches, k.fetches, k.inputTokens, k.outputTokens, k.cacheRead, k.cacheWrite, k.cost == null ? '' : k.cost.toFixed(4), k.user].map(q).join(','));
  return [head.join(','), ...lines].join('\n') + '\n';
}

/* ---------- actions ---------- */
async function saveVersion(rules, instruction, summary, diff) {
  const { n } = await api(`/clients/${st.cid}/rules`, { body: { rules, instruction, summary, diff } });
  toast('Saved v' + n); await loadClient(st.cid);
}
async function draft(scope) {
  const isB = scope === 'base', ta = $(isB ? 'b-instr' : 'r-instr'), stat = $(isB ? 'b-status' : 'r-status'), btn = $(isB ? 'b-apply' : 'r-apply');
  const instruction = ta.value.trim(); if (!instruction) { stat.textContent = 'Write an instruction first.'; return; }
  btn.disabled = true; stat.textContent = 'Drafting… this takes up to a minute.';
  const cid = st.cid;
  try {
    const P = await api(isB ? '/team-rulebook/draft' : `/clients/${cid}/rules/draft`, { body: { instruction } });
    if (isB) st.bpending = P; else if (cid === st.cid) st.pending = P;
    stat.textContent = P.diff.length ? 'Check the edits below, then save.' : 'No edits proposed.';
    if (!isB && cid === st.cid) loadClient(cid); // the draft adds to this prospect's API cost
  } catch (e) { stat.textContent = e.message; }
  btn.disabled = false; renderRules(); labelCells();
}
function readJsonFile(input, cb) {
  const f = input.files && input.files[0]; if (!f) return;
  f.text().then((t) => { input.value = ''; let j = null; try { j = JSON.parse(t); } catch {} const bad = j ? validRules(j) : 'That file is not valid JSON.'; if (bad) toast(bad); else cb(j, f.name); });
}

$('newf').addEventListener('submit', async (e) => {
  e.preventDefault(); $('n-go').disabled = true;
  try { const { id } = await api('/clients', { body: { name: $('n-name').value, website: $('n-web').value } }); $('n-name').value = ''; $('n-web').value = ''; await loadClients(); st.tab = 'dd'; location.hash = 'c-' + id; }
  catch (err) { toast(err.message); }
  $('n-go').disabled = false;
});
$('q').addEventListener('input', renderList);
$('r-import').addEventListener('change', (e) => readJsonFile(e.target, (j, n) => saveVersion(j, 'Imported the rules file ' + n + '.', 'Imported from a file', []).catch((err) => toast(err.message))));
$('b-import').addEventListener('change', (e) => readJsonFile(e.target, async (j, n) => { try { await api('/team-rulebook', { body: { rules: j, instruction: 'Replaced from the file ' + n + '.', summary: 'Imported from a file', diff: [] } }); toast('Team rulebook replaced'); loadTeam(); } catch (err) { toast(err.message); } }));

document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  try {
    if (d.open) location.hash = 'c-' + d.open;
    else if (d.tab) { st.tab = d.tab; localStorage.setItem('dd-tab', d.tab); renderWS(); }
    else if (d.why) {
      st.tab = 'money'; localStorage.setItem('dd-tab', 'money'); renderWS();
      const card = $('why-' + d.why);
      if (card) { card.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash'); }
    }
    else if (b.id === 'dd-run' || b.id === 'wf-run') { const k = b.id.slice(0, 2); b.disabled = true; watch(await api(`/clients/${st.cid}/${k === 'dd' ? 'dd' : 'workflow'}`, { body: {} })); }
    else if (b.id === 'dd-stop' || b.id === 'wf-stop') { const p = st.polls[b.id.slice(0, 2)]; if (p) await api(`/jobs/${p.id}/cancel`, { body: {} }); }
    else if (b.id === 'wf-copy') copy(st.data.wf.result.firstEmail || '');
    else if (d.rev) { const cur = (st.data.dd.review || {})[d.rev]; await api(`/clients/${st.cid}/review`, { body: { factId: d.rev, value: cur === d.v ? null : d.v } }); await loadClient(st.cid); }
    else if (b.id === 'r-apply') draft('client');
    else if (b.id === 'b-apply') draft('base');
    else if (d.discard) { if (d.discard === 'base') st.bpending = null; else st.pending = null; renderRules(); }
    else if (d.save === 'client' && st.pending) { b.disabled = true; const P = st.pending; await saveVersion(P.next, P.instruction, P.summary, P.diff); st.pending = null; $('r-instr').value = ''; $('r-status').textContent = ''; renderRules(); }
    else if (d.save === 'base' && st.bpending) { b.disabled = true; const P = st.bpending; await api('/team-rulebook', { body: { rules: P.next, instruction: P.instruction, summary: P.summary, diff: P.diff } }); st.bpending = null; $('b-instr').value = ''; $('b-status').textContent = ''; toast('Team rulebook saved'); await loadTeam(); }
    else if (d.usev) { await api(`/clients/${st.cid}/rules/use`, { body: { n: Number(d.usev) } }); toast('Now using v' + d.usev); await loadClient(st.cid); }
    else if (b.id === 'r-json-save') { let j = null; try { j = JSON.parse($('r-json').value); } catch {} const bad = j ? validRules(j) : 'That is not valid JSON.'; if (bad) return toast(bad); await saveVersion(j, 'Edited the rules file directly.', 'Manual edit', []); }
    else if (b.id === 'r-rebase') await saveVersion(st.team ? st.team.current.rules : DEFAULT_RULES, 'Reset to the current team rulebook.', 'Copied from the team rulebook', []);
    else if (b.id === 'r-export') { const V = activeVersion(); download(`rampart-rules-${slug(st.data.client.name)}-v${V.n}.json`, JSON.stringify(V.rules, null, 2), 'application/json'); }
    else if (b.id === 'b-export') download('rampart-team-rulebook.json', JSON.stringify(st.team.current.rules, null, 2), 'application/json');
    else if (b.id === 'c-refresh') { await loadCosts(); toast('Updated'); }
    else if (b.id === 'c-export' && st.costs) download(`rampart-api-costs-${new Date().toISOString().slice(0, 10)}.csv`, costsCsv(), 'text/csv');
    else if (b.id === 'p-copy') copy($('p-out').textContent);
    else if (b.id === 'p-dl') download(`rampart-proposal-${slug(st.data.client.name)}.md`, $('p-out').textContent, 'text/markdown');
    else if (b.id === 'del') {
      if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Click again to delete ' + st.data.client.name; setTimeout(() => { delete b.dataset.arm; b.textContent = 'Delete prospect'; }, 5000); return; }
      delete b.dataset.arm; b.textContent = 'Delete prospect';
      await api('/clients/' + st.cid, { method: 'DELETE' }); toast('Deleted'); st.cid = null; st.data = null; history.replaceState(null, '', location.pathname); await loadClients(); route();
    }
  } catch (err) { toast(err.message); b.disabled = false; }
});

boot().catch((e) => { console.error(e); toast('Could not reach the server.'); });
