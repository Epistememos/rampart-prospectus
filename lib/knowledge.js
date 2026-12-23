// The Rampart knowledge base: what the desk knows about Rampart itself, its
// categories, terms, industries, member results, buyers and objections.
//
// Today it is a Markdown file (knowledge/rampart.md, or KNOWLEDGE_FILE), split
// into sections by "## Title {#id}" headings. It stands in for the Rampart
// ontology: to switch to the ontology, change loadKnowledge() to read it and
// return the same shape ({ title, updated, status, intro, sections: [{ id,
// title, body, kind, key }] }). Nothing else in the app reads the file.
//
// Section ids are what Claude cites, as kb:<id>. "cat-<key>" sections belong to
// the savings-rules category <key>, "ind-<key>" sections to the industry <key>.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = process.env.KNOWLEDGE_FILE ? path.resolve(process.env.KNOWLEDGE_FILE) : path.join(here, '..', 'knowledge', 'rampart.md');

let cache = { mtime: 0, kb: null };

// Reads and parses the file, again only when it has changed. null if it is missing.
export function loadKnowledge() {
  let stat;
  try { stat = fs.statSync(FILE); } catch { return null; }
  if (cache.kb && cache.mtime === stat.mtimeMs) return cache.kb;
  const text = fs.readFileSync(FILE, 'utf8').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const meta = {};
  let rest = text;
  const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (fm) {
    for (const line of fm[1].split('\n')) { const m = line.match(/^(\w+):\s*(.*)$/); if (m) meta[m[1]] = m[2].trim(); }
    rest = text.slice(fm[0].length);
  }
  const sections = [], intro = [];
  let cur = null;
  for (const line of rest.split('\n')) {
    const h = line.match(/^## (.+?)\s*(?:\{#([a-z0-9-]+)\})?\s*$/);
    if (h) {
      const id = h[2] || h[1].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const pre = id.match(/^(cat|ind)-(.+)$/);
      cur = { id, title: h[1], kind: pre ? pre[1] : 'topic', key: pre ? pre[2] : null, lines: [] };
      sections.push(cur);
    } else (cur ? cur.lines : intro).push(line);
  }
  const kb = {
    file: path.relative(path.join(here, '..'), FILE).replace(/\\/g, '/'),
    title: meta.title || 'Rampart knowledge', updated: meta.updated || null, status: meta.status || '',
    changedAt: stat.mtimeMs, intro: intro.join('\n').trim(),
    sections: sections.map(({ lines, ...s }) => ({ ...s, body: lines.join('\n').trim() })),
  };
  cache = { mtime: stat.mtimeMs, kb };
  return kb;
}

// The sections that matter for one prospect: every general section, the
// sections of the categories in scope, car rental (not in the rules, an add-on),
// and the prospect's industry (or the one for industries Rampart does not list).
// Links are reduced to their text to keep the prompt short.
export function knowledgeFor({ categories = [], industry }) {
  const kb = loadKnowledge();
  if (!kb) return null;
  const has = (id) => kb.sections.some((s) => s.id === id);
  const ind = has('ind-' + industry) ? 'ind-' + industry : 'ind-other';
  const want = (s) => s.id !== 'sources' && (s.kind === 'topic' || s.id === ind || s.id === 'cat-carrental' || (s.kind === 'cat' && categories.includes(s.key)));
  const picked = kb.sections.filter(want);
  const plain = (t) => t.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1');
  return {
    ids: picked.map((s) => s.id),
    updated: kb.updated,
    text: picked.map((s) => `<section id="kb:${s.id}" title="${s.title.replace(/"/g, "'")}">\n${plain(s.body)}\n</section>`).join('\n\n'),
  };
}

/* ---------- editing from the app ---------- */
// Each save first copies the current file to data/knowledge-history/, so any
// edit can be undone by hand. Ids never change once a section exists.
const HISTORY = path.join(here, '..', 'data', 'knowledge-history');
const headingId = (line) => {
  const h = line.match(/^## (.+?)\s*(?:\{#([a-z0-9-]+)\})?\s*$/);
  return h ? h[2] || h[1].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : null;
};
const oneLine = (t) => String(t || '').replace(/[\r\n]+/g, ' ').replace(/\{#/g, '{').trim().slice(0, 120);
// A body may not open a new top-level section: its "## " headings become "### ".
const cleanBody = (b) => String(b || '').replace(/\r\n?/g, '\n').replace(/^## /gm, '### ').trim();

function readLines() { return fs.readFileSync(FILE, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n'); }
function write(lines, user) {
  fs.mkdirSync(HISTORY, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  fs.copyFileSync(FILE, path.join(HISTORY, `rampart-${stamp}.md`));
  let text = lines.join('\n');
  const today = new Date().toISOString().slice(0, 10);
  text = text.replace(/^(---\n[\s\S]*?\nupdated:)\s*.*$/m, `$1 ${today}`);
  fs.writeFileSync(FILE, text.endsWith('\n') ? text : text + '\n');
  cache = { mtime: 0, kb: null };
  return loadKnowledge();
}

export function saveSection(id, { title, body }, user) {
  const L = readLines();
  const at = L.findIndex((l) => headingId(l) === id);
  if (at < 0) return null;
  let end = L.findIndex((l, i) => i > at && /^## /.test(l));
  if (end < 0) end = L.length;
  const t = oneLine(title) || L[at].replace(/^## /, '').replace(/\s*\{#.*\}\s*$/, '');
  L.splice(at, end - at, `## ${t} {#${id}}`, '', ...cleanBody(body).split('\n'), '');
  return write(L, user);
}

export function addSection({ title, body }, user) {
  const t = oneLine(title);
  if (!t) return null;
  const L = readLines(), ids = new Set(L.map(headingId).filter(Boolean));
  const baseId = t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'section';
  let id = baseId, n = 2;
  while (ids.has(id)) id = `${baseId}-${n++}`;
  // New sections go before Sources, which stays last.
  let at = L.findIndex((l) => headingId(l) === 'sources');
  if (at < 0) at = L.length;
  L.splice(at, 0, `## ${t} {#${id}}`, '', ...cleanBody(body).split('\n'), '');
  return { id, kb: write(L, user) };
}
