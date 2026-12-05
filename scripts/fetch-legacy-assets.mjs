// One-time rescue of the images that only exist on the old Grok-built deploy.
// Netlify keeps every deploy forever at its permalink, so we pull from there.
// Safe to re-run: files that already exist are skipped.
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEGACY = process.env.LEGACY_DEPLOY_URL || 'https://6b0b8e8d942161504252b2f2--catch-ledger-8c6623.netlify.app';

const gallery = JSON.parse(readFileSync(join(ROOT, 'data/gallery.json'), 'utf8'));
const paths = new Set(['/img/miso.webp', ...gallery.items.map((g) => g.src).filter((s) => s.startsWith('/'))]);

let got = 0, skipped = 0, failed = 0;
for (const p of paths) {
  const out = join(ROOT, 'public', p);
  if (existsSync(out)) { skipped++; continue; }
  try {
    const res = await fetch(LEGACY + p);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const type = res.headers.get('content-type') || '';
    if (type.includes('text/html')) throw new Error('got an HTML page, not an image');
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, Buffer.from(await res.arrayBuffer()));
    console.log(`saved ${p}`); got++;
  } catch (e) {
    console.warn(`could not fetch ${p}: ${e.message}`); failed++;
  }
}
console.log(`legacy assets: ${got} saved, ${skipped} already present, ${failed} failed`);
