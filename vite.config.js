import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The commit this build came from. Cloudflare Workers Builds sets WORKERS_CI_COMMIT_SHA;
// locally fall back to git. The "Sync now" button compares it with main to know when
// a fresh build is live.
function buildSha() {
  if (process.env.WORKERS_CI_COMMIT_SHA) return process.env.WORKERS_CI_COMMIT_SHA;
  try { return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; }
}
const SHA = buildSha();

const versionFile = {
  name: 'catch-ledger-version',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ sha: SHA }) + '\n' });
  },
};

export default defineConfig({
  plugins: [react(), versionFile],
  define: { __BUILD_SHA__: JSON.stringify(SHA) },
});
