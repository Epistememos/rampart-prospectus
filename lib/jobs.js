// Long Claude calls run as background jobs; the browser polls their progress.
import crypto from 'node:crypto';

const jobs = new Map();

export function startJob({ kind, clientId, user, run }) {
  for (const j of jobs.values()) if (j.kind === kind && j.clientId === clientId && j.status === 'running') return j;
  const job = { id: crypto.randomBytes(8).toString('hex'), kind, clientId, user, status: 'running', progress: [], error: null, startedAt: Date.now(), endedAt: null, ctl: new AbortController() };
  jobs.set(job.id, job);
  const progress = (t) => { job.progress.push({ t: Date.now(), text: String(t).slice(0, 300) }); if (job.progress.length > 60) job.progress.shift(); };
  Promise.resolve().then(() => run({ signal: job.ctl.signal, progress }))
    .then(() => { job.status = 'done'; })
    .catch((e) => { job.status = job.ctl.signal.aborted ? 'cancelled' : 'error'; job.error = job.ctl.signal.aborted ? 'Stopped.' : (e && e.message) || 'Something went wrong.'; if (!job.ctl.signal.aborted) console.error(`[job ${kind}]`, e); })
    .finally(() => { job.endedAt = Date.now(); setTimeout(() => jobs.delete(job.id), 30 * 60e3); });
  return job;
}

export const view = (j) => j && ({ id: j.id, kind: j.kind, clientId: j.clientId, user: j.user, status: j.status, progress: j.progress, error: j.error, startedAt: j.startedAt, endedAt: j.endedAt });
export const getJob = (id) => jobs.get(id);
export const clientJobs = (clientId) => [...jobs.values()].filter((j) => j.clientId === clientId && (j.status === 'running' || Date.now() - j.endedAt < 60e3));
export function cancelJob(id) { const j = jobs.get(id); if (j && j.status === 'running') j.ctl.abort(); return j; }
