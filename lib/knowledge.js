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
