import { useEffect, useRef, useState } from 'react';

/* global __BUILD_SHA__ */
const BUILD_SHA = typeof __BUILD_SHA__ === 'string' ? __BUILD_SHA__ : '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (s) => (s >= 60 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`);

async function getJSON(url, init) {
  const res = await fetch(url, { cache: 'no-store', ...init });
  let body = null;
  try { body = await res.json(); } catch { /* not JSON */ }
  return { status: res.status, body };
}

const LABEL = {
  idle: 'Sync now',
  starting: 'Calling the guild…',
  running: 'Pulling from osu!…',
  deploying: 'New hunt logged, updating…',
};

export default function SyncButton() {
  const [phase, setPhase] = useState('idle');
  const [note, setNote] = useState('');
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const busy = phase !== 'idle';

  async function waitForRun(since) {
    const deadline = Date.now() + 5 * 60e3;
    while (alive.current && Date.now() < deadline) {
      await sleep(5000);
      const { status, body } = await getJSON('/api/sync');
      if (status !== 200 || !body?.run) continue;
      const fresh = Date.parse(body.run.createdAt) >= since;
      if (!fresh) continue;
      if (body.run.status !== 'completed') { setPhase('running'); continue; }
      return body;
    }
    return null;
  }

  async function waitForDeploy(sha) {
    const deadline = Date.now() + 6 * 60e3;
    while (alive.current && Date.now() < deadline) {
      await sleep(6000);
      const { status, body } = await getJSON(`/version.json?t=${Date.now()}`);
      if (status === 200 && body?.sha === sha) return true;
    }
    return false;
  }

  async function run() {
    setNote('');
    setPhase('starting');
    try {
      const since = Date.now() - 20e3;
      const { status, body } = await getJSON('/api/sync', { method: 'POST' });
      if (status === 503) { setNote('The sync button isn’t switched on yet.'); return setPhase('idle'); }
      if (status === 429) { setNote(`Synced moments ago. Try again in ${fmt(body?.retryAfter ?? 60)}.`); return setPhase('idle'); }
      if (status !== 202 && status !== 409) { setNote('The guild didn’t answer. Try again in a bit.'); return setPhase('idle'); }

      setPhase('running');
      const done = await waitForRun(status === 409 ? Date.parse(body.run.createdAt) : since);
      if (!done) { setNote('Still syncing. Refresh in a minute.'); return setPhase('idle'); }
      if (done.run.conclusion !== 'success') { setNote('That sync failed on GitHub. Try again in a few minutes.'); return setPhase('idle'); }
      if (!done.mainSha || done.mainSha === BUILD_SHA) { setNote('Synced. Nothing new from osu! since the last report.'); return setPhase('idle'); }

      setPhase('deploying');
      if (await waitForDeploy(done.mainSha)) { location.reload(); return; }
      setNote('Synced. The new page is still building, refresh in a minute.');
      setPhase('idle');
    } catch {
      setNote('The guild didn’t answer. Try again in a bit.');
      setPhase('idle');
    }
  }

  return (
    <div className="sync-now">
      <button type="button" className="sync-btn" onClick={run} disabled={busy} aria-busy={busy}>
        {busy && <span className="sync-spin" aria-hidden="true" />}
        {LABEL[phase]}
      </button>
      <p className="sync-note" role="status" aria-live="polite">{note}</p>
    </div>
  );
}
