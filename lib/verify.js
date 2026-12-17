// Independent source checks: the server fetches each cited page itself and
// looks for the fact's quote on it. Private and internal addresses are refused.
import dns from 'node:dns/promises';
import net from 'node:net';

function isPrivate(ip) {
  if (net.isIPv6(ip)) {
    const x = ip.toLowerCase();
    if (x.startsWith('::ffff:')) return isPrivate(x.slice(7));
    return x === '::1' || x === '::' || /^f[cd]/.test(x) || /^fe[89ab]/.test(x);
  }
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some((n) => Number.isNaN(n))) return true;
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

async function safeFetch(url, { timeout = 12000, maxBytes = 3_000_000 } = {}) {
  let u = new URL(url);
  for (let hop = 0; hop < 5; hop++) {
    if (!/^https?:$/.test(u.protocol)) throw new Error('unsupported protocol');
    if (net.isIP(u.hostname) ? isPrivate(u.hostname) : (await dns.lookup(u.hostname, { all: true })).some((a) => isPrivate(a.address))) {
      throw new Error('private address');
    }
    const res = await fetch(u, {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeout),
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; DealDeskSourceCheck/1.0)', accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5' },
    });
    const loc = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && loc) { u = new URL(loc, u); continue; }
    const type = res.headers.get('content-type') || '';
    if (!res.ok) return { status: res.status, type, text: '' };
    if (!/text|html|xml|json/i.test(type)) { res.body?.cancel(); return { status: res.status, type, text: null }; }
    const reader = res.body.getReader(); const chunks = []; let size = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; chunks.push(value); if (size > maxBytes) { reader.cancel(); break; } }
    return { status: res.status, type, text: Buffer.concat(chunks).toString('utf8'), finalUrl: u.href };
  }
  throw new Error('too many redirects');
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', ndash: '-', mdash: '-' };
function htmlToText(h) {
  return h.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? ' ');
}
const norm = (s) => String(s || '').toLowerCase().replace(/[‘’“”]/g, "'").replace(/[^a-z0-9$%.]+/g, ' ').replace(/\s+/g, ' ').trim();
export const normUrl = (u) => { try { const x = new URL(u); return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '')).toLowerCase(); } catch { return ''; } };

function matchQuote(pageText, quote) {
  const p = norm(pageText), q = norm(quote);
  if (!q) return 'no_quote';
  if (p.includes(q)) return 'quote_found';
  const words = q.split(' ').filter((w) => w.length >= 3);
  if (!words.length) return 'quote_missing';
  const set = new Set(p.split(' '));
  return words.filter((w) => set.has(w)).length / words.length >= 0.8 ? 'quote_close' : 'quote_missing';
}

// Returns { [factId]: { status, inSearch, detail } }
export async function verifyFacts(facts, sources, { concurrency = 5 } = {}) {
  const searched = new Set((sources || []).map((s) => normUrl(s.url)));
  const pages = new Map();
  const urls = [...new Set(facts.map((f) => f.source_url).filter((u) => /^https?:\/\//i.test(u || '')))];
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, async () => {
    while (i < urls.length) {
      const url = urls[i++];
      try { pages.set(url, await safeFetch(url)); } catch (e) { pages.set(url, { error: e.name === 'TimeoutError' ? 'timed out' : e.message }); }
    }
  }));
  const out = {};
  for (const f of facts) {
    const inSearch = searched.has(normUrl(f.source_url));
    const pg = pages.get(f.source_url);
    let status, detail = '';
    if (!pg) { status = 'no_source'; }
    else if (pg.error) { status = 'unreachable'; detail = pg.error; }
    else if (pg.text === null) { status = 'not_checked'; detail = 'Not a web page (' + (pg.type.split(';')[0] || 'unknown type') + ')'; }
    else if (!pg.text) { status = 'unreachable'; detail = 'HTTP ' + pg.status; }
    else { status = matchQuote(/html|xml/i.test(pg.type) ? htmlToText(pg.text) : pg.text, f.quote); }
    out[f.id] = { status, inSearch, detail };
  }
  return out;
}
