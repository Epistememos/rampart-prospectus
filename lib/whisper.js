// Speech to text for live calls, with the open Whisper model running on this
// computer through whisper.cpp's server (tools/whisper, not in git). Audio never
// leaves the machine. The server is started on first use and stopped with the app.
//
// WHISPER_URL points at another whisper.cpp-compatible server instead (a GPU box,
// or a hosted service behind the same API); then nothing is started here.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.resolve(root, process.env.WHISPER_DIR || 'tools/whisper');
const BIN = path.join(DIR, 'bin', 'Release', process.platform === 'win32' ? 'whisper-server.exe' : 'whisper-server');
const MODEL = path.resolve(DIR, process.env.WHISPER_MODEL || 'models/ggml-large-v3-turbo-q8_0.bin');
const VAD = path.join(DIR, 'models', 'ggml-silero-v5.1.2.bin');
const PORT = Number(process.env.WHISPER_PORT) || 8178;
const EXTERNAL = (process.env.WHISPER_URL || '').replace(/\/+$/, '');
const URL_BASE = EXTERNAL || `http://127.0.0.1:${PORT}`;

let child = null, starting = null, lastError = null;

export function whisperStatus() {
  const installed = EXTERNAL ? true : fs.existsSync(BIN) && fs.existsSync(MODEL);
  return {
    installed, external: !!EXTERNAL, running: EXTERNAL ? true : !!child, starting: !!starting && !child,
    model: EXTERNAL ? 'external server' : path.basename(MODEL), error: lastError,
  };
}

async function up() {
  try { const r = await fetch(URL_BASE + '/', { signal: AbortSignal.timeout(1500) }); return r.status < 500; } catch { return false; }
}

// Starts the server once; later calls share the same promise.
export function ensureWhisper() {
  if (EXTERNAL || child) return Promise.resolve();
  if (starting) return starting;
  starting = (async () => {
    if (await up()) return; // already running (for example, started by hand)
    if (!fs.existsSync(BIN) || !fs.existsSync(MODEL)) throw new Error('Whisper is not installed in tools/whisper. See the README.');
    const args = ['-m', MODEL, '--host', '127.0.0.1', '--port', String(PORT), '-l', 'auto', '-t', '6', '-sns'];
    if (fs.existsSync(VAD)) args.push('--vad', '-vm', VAD);
    const p = spawn(BIN, args, { cwd: DIR, stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let log = '';
    p.stderr.on('data', (d) => { log = (log + d).slice(-4000); });
    p.on('exit', (code) => { if (child === p) child = null; if (code) lastError = `Whisper stopped (code ${code}). ${log.split('\n').slice(-3).join(' ')}`; });
    for (let i = 0; i < 120; i++) { // the model takes a few seconds to load
      if (p.exitCode != null) throw new Error(lastError || 'Whisper could not start.');
      if (await up()) { child = p; lastError = null; return; }
      await new Promise((r) => setTimeout(r, 500));
    }
    p.kill();
    throw new Error('Whisper took too long to start.');
  })().finally(() => { starting = null; });
  return starting;
}
const stop = () => { if (child) { child.kill(); child = null; } };
process.on('exit', stop);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { stop(); process.exit(0); });

// What Whisper tends to "hear" in silence or music: drop it.
const NOISE = [
  /sous-titr(es|age)[^.]*?(amara\.org|st' ?501|radio-canada)?\.?/gi, /merci d'avoir regardé[^.]*\.?/gi, /thank you for watching[^.]*\.?/gi,
  /\[(musique|music|blank_audio|silence|applause|applaudissements)\]/gi, /\((musique|music|rires|laughs)\)/gi, /♪+/g,
];
function clean(t) {
  let s = String(t || '').replace(/\s+/g, ' ').trim();
  for (const re of NOISE) s = s.replace(re, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  return /[\p{L}\p{N}]/u.test(s) && s.length > 1 ? s : '';
}

// One request at a time: the server transcribes in order anyway, and both sides
// of a call send audio.
let queue = Promise.resolve();
export function transcribe(wav, { language = 'auto', prompt = '' } = {}) {
  const run = async () => {
    await ensureWhisper();
    const form = new FormData();
    form.append('file', new Blob([wav], { type: 'audio/wav' }), 'chunk.wav');
    form.append('response_format', 'json');
    form.append('language', ['fr', 'en'].includes(language) ? language : 'auto');
    if (prompt) form.append('prompt', prompt.slice(0, 400));
    const r = await fetch(URL_BASE + '/inference', { method: 'POST', body: form, signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error('Whisper could not transcribe this audio (' + r.status + ').');
    const j = await r.json();
    return clean(j.text);
  };
  const p = queue.then(run, run);
  queue = p.catch(() => {});
  return p;
}
