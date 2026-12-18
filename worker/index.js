// Catch Ledger Worker: serves the built site (dist/) and the "Sync now" API.
//
// GET  /api/sync  -> latest sync run + latest commit on main
// POST /api/sync  -> starts .github/workflows/sync.yml, unless a run is still going
//                    or one started in the last COOLDOWN_MS (the site is public, so
//                    this keeps strangers from hammering it)
//
// Needs the Worker secret GITHUB_TOKEN: a fine-grained GitHub token for this repo only,
// with "Actions: Read and write". Without it the API answers 503 and the button says so.
const REPO = 'CLDestinyStudios/catch-ledger';
const WORKFLOW = 'sync.yml';
const COOLDOWN_MS = 3 * 60 * 1000;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

function gh(env, path, init = {}) {
  return fetch(`https://api.github.com/repos/${REPO}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'catch-ledger-sync-button',
      ...(init.headers || {}),
    },
  });
}

async function status(env) {
  const [runsRes, mainRes] = await Promise.all([gh(env, `/actions/workflows/${WORKFLOW}/runs?per_page=1`), gh(env, '/commits/main')]);
  if (!runsRes.ok) throw new Error(`GitHub runs: HTTP ${runsRes.status}`);
  const run = (await runsRes.json()).workflow_runs?.[0] ?? null;
  const mainSha = mainRes.ok ? (await mainRes.json()).sha : null;
  return {
    run: run && { id: run.id, status: run.status, conclusion: run.conclusion, createdAt: run.created_at, event: run.event },
    mainSha,
  };
}

async function handleSync(req, env, url) {
  if (!env.GITHUB_TOKEN) return json({ error: 'not-configured' }, 503);
  if (req.method === 'GET') return json(await status(env));
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, 405);

  const origin = req.headers.get('Origin');
  if (origin && origin !== url.origin) return json({ error: 'forbidden' }, 403);

  const s = await status(env);
  if (s.run) {
    const age = Date.now() - Date.parse(s.run.createdAt);
    if (s.run.status !== 'completed') return json({ error: 'running', ...s }, 409);
    if (age < COOLDOWN_MS) return json({ error: 'cooldown', retryAfter: Math.ceil((COOLDOWN_MS - age) / 1000), ...s }, 429);
  }
  const res = await gh(env, `/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref: 'main' }),
  });
  if (res.status !== 204) return json({ error: 'github', status: res.status }, 502);
  return json({ ok: true, startedAt: new Date().toISOString() }, 202);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/sync') {
      try {
        return await handleSync(req, env, url);
      } catch (e) {
        return json({ error: 'github', message: String(e.message || e) }, 502);
      }
    }
    if (url.pathname.startsWith('/api/')) return json({ error: 'not-found' }, 404);
    return env.ASSETS.fetch(req);
  },
};
