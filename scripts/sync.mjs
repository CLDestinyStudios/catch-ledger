// Catch Ledger auto-sync (osu!catch / fruits).
// Pulls the osu!catch (fruits) profile from the osu! API v2, writes a snapshot,
// refreshes the top-100 bounties, stamps milestones, and advances quests.
//
// Env:
//   OSU_CLIENT_ID, OSU_CLIENT_SECRET  – from https://osu.ppy.sh/home/account/edit#oauth
//   OSU_USER                          – username or numeric user id
//   SYNC_FIXTURE (optional)           – folder with user.json/best.json/recent.json for offline testing
//   SYNC_NOW (optional)               – ISO timestamp to pretend "now" is (testing)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = (n) => join(ROOT, 'data', n);
const load = (n) => JSON.parse(readFileSync(file(n), 'utf8'));
const save = (n, v) => writeFileSync(file(n), JSON.stringify(v, null, 1) + '\n');

const TZ = 'America/Los_Angeles';
const API = 'https://osu.ppy.sh/api/v2';

// ---------- fetching ----------
async function token() {
  const res = await fetch('https://osu.ppy.sh/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_id: Number(process.env.OSU_CLIENT_ID), client_secret: process.env.OSU_CLIENT_SECRET,
      grant_type: 'client_credentials', scope: 'public',
    }),
  });
  if (!res.ok) throw new Error(`osu! token request failed: HTTP ${res.status}. Check OSU_CLIENT_ID / OSU_CLIENT_SECRET.`);
  return (await res.json()).access_token;
}

async function api(path, tok) {
  const res = await fetch(API + path, { headers: { Authorization: `Bearer ${tok}`, Accept: 'application/json', 'x-api-version': '20240529' } });
  if (!res.ok) throw new Error(`osu! API ${path} failed: HTTP ${res.status}`);
  return res.json();
}

async function fetchAll() {
  if (process.env.SYNC_FIXTURE) {
    const f = (n) => JSON.parse(readFileSync(join(process.env.SYNC_FIXTURE, n), 'utf8'));
    return { user: f('user.json'), best: f('best.json'), recent: f('recent.json') };
  }
  for (const k of ['OSU_CLIENT_ID', 'OSU_CLIENT_SECRET', 'OSU_USER']) if (!process.env[k]) throw new Error(`Missing ${k}. Add it as a GitHub Actions secret.`);
  const tok = await token();
  const who = String(process.env.OSU_USER).trim();
  const ref = /^\d+$/.test(who) ? who : `@${who}`;
  const user = await api(`/users/${encodeURIComponent(ref)}/fruits`, tok);
  const best = await api(`/users/${user.id}/scores/best?mode=fruits&limit=100`, tok);
  const recent = await api(`/users/${user.id}/scores/recent?mode=fruits&limit=100&include_fails=0`, tok);
  return { user, best, recent };
}

// ---------- helpers ----------
const now = process.env.SYNC_NOW ? new Date(process.env.SYNC_NOW) : new Date();
function ptParts(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}
function slotFor(d) {
  const { date, hour } = ptParts(d);
  if (hour < 5) return { date: ptParts(new Date(d.getTime() - 6 * 3600e3)).date, slot: 'night' };
  if (hour < 12) return { date, slot: 'morning' };
  if (hour < 20) return { date, slot: 'evening' };
  return { date, slot: 'night' };
}
const SLOT_ORDER = { morning: 0, undefined: 1, evening: 2, night: 3 };
const byEntry = (a, b) => a.date.localeCompare(b.date) || (SLOT_ORDER[a.slot] ?? 1) - (SLOT_ORDER[b.slot] ?? 1);
const n = (v) => (v == null ? '–' : Math.round(v).toLocaleString('en-US'));
const pp2 = (v) => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
const SLOT_WORD = { morning: 'Morning', evening: 'Evening', night: 'Night' };

// Normalise a score from either API format.
function score(s) {
  const bm = s.beatmap ?? {}, set = s.beatmapset ?? {};
  const acc = s.accuracy > 1 ? s.accuracy : s.accuracy * 100;
  const mods = (s.mods ?? []).map((m) => (typeof m === 'string' ? m : m.acronym)).filter((m) => m && m !== 'CL');
  const when = s.ended_at ?? s.created_at;
  return {
    date: when ? ptParts(new Date(when)).date : ptParts(now).date,
    map: `${set.artist ?? '?'} — ${set.title ?? '?'}`,
    difficulty: bm.version ?? '?',
    stars: bm.difficulty_rating != null ? Math.round(bm.difficulty_rating * 100) / 100 : null,
    mods,
    accuracy: Math.round(acc * 100) / 100,
    pp: s.pp != null ? Math.round(s.pp * 100) / 100 : null,
    maxCombo: s.max_combo ?? null,
    notes: '',
    screenshot: null,
    cover: set.covers?.['cover@2x'] ?? (bm.beatmapset_id ? `https://assets.ppy.sh/beatmaps/${bm.beatmapset_id}/covers/cover@2x.jpg` : null),
    scoreRank: s.rank,
    beatmapsetId: bm.beatmapset_id ?? set.id ?? null,
    beatmapId: bm.id ?? null,
    fc: Boolean(s.is_perfect_combo ?? s.legacy_perfect ?? s.perfect),
    passed: s.passed !== false,
  };
}
const key = (p) => `${p.beatmapsetId}|${(p.difficulty || '').toLowerCase()}`;
const label = (p) => `${p.map} [${p.difficulty}]`;
const shortName = (p) => p.map.split(' — ').pop();
const isSS = (p) => p.scoreRank === 'X' || p.scoreRank === 'XH';

// ---------- main ----------
const { user, best, recent } = await fetchAll();
const stats = load('stats.json');
const ms = load('milestones.json');
const tp = load('topPlays.json');
const meta = load('meta.json');

const st = user.statistics ?? {};
const { date, slot } = slotFor(now);
const snap = {
  date, slot,
  globalRank: st.global_rank ?? null,
  countryRank: st.country_rank ?? null,
  pp: st.pp != null ? Math.round(st.pp * 100) / 100 : null,
  accuracy: st.hit_accuracy != null ? Math.round(st.hit_accuracy * 100) / 100 : null,
  playCount: st.play_count ?? null,
  playTimeSeconds: st.play_time ?? null,
  level: st.level?.current ?? null,
  levelProgress: st.level?.progress ?? null,
  rankedScore: st.ranked_score ?? null,
  totalScore: st.total_score ?? null,
  totalHits: st.total_hits ?? null,
  medals: Array.isArray(user.user_achievements) ? user.user_achievements.length : null,
  maxCombo: st.maximum_combo ?? null,
  grades: st.grade_counts ? { ss: st.grade_counts.ss ?? 0, ssh: st.grade_counts.ssh ?? 0, s: st.grade_counts.s ?? 0, sh: st.grade_counts.sh ?? 0, a: st.grade_counts.a ?? 0 } : null,
};
if (user.country_code) stats.country = user.country_code;
const C = stats.country;

const snaps = [...stats.snapshots].sort(byEntry);
const prev = snaps.at(-1) ?? null;
const unchanged = prev && prev.playCount === snap.playCount && prev.pp === snap.pp && prev.globalRank === snap.globalRank;
if (unchanged) {
  console.log('No change since the last snapshot. Nothing to write.');
  process.exit(0);
}

// Replace a snapshot already in this date+slot, else append.
const sameSlot = snaps.findIndex((s) => s.date === date && (s.slot ?? null) === slot);
if (sameSlot >= 0) snaps[sameSlot] = snap; else snaps.push(snap);
stats.snapshots = snaps.sort(byEntry);
// Compare against the last snapshot from before this slot.
const base = [...stats.snapshots].filter((s) => byEntry(s, snap) < 0).at(-1) ?? null;

const stamps = [];
let order = Math.max(0, ...ms.milestones.filter((m) => m.date === date && m.slot === slot).map((m) => m.order ?? 0));
const stamp = (title, details, extra = {}) => {
  if (ms.milestones.some((m) => m.title === title)) return; // never stamp twice
  stamps.push({ date, slot, order: ++order, title, details, photo: null, ...extra });
};
const where = `${SLOT_WORD[slot]} API sync.`;
const status = `Global rank ${n(snap.globalRank)}, ${C} rank ${n(snap.countryRank)}, ${snap.pp != null ? pp2(snap.pp) : '–'} pp.`;

// Rank marks: highest round mark crossed this sync.
function crossed(oldV, newV, step) {
  if (oldV == null || newV == null || newV >= oldV) return null;
  const mark = Math.floor((oldV - 1) / step) * step; // first mark below the old rank
  if (newV > mark) return null;
  let best = mark; while (best - step >= newV) best -= step;
  return best;
}
const gMark = crossed(base?.globalRank, snap.globalRank, 500);
if (gMark) stamp(`Broke top ${n(gMark)} global`, `${where} ${status}`, { major: gMark % 1000 === 0 || gMark <= 10000 });
const cMark = crossed(base?.countryRank, snap.countryRank, 100);
if (cMark) stamp(`Broke top ${n(cMark)} ${C}`, `${where} Country rank ${n(snap.countryRank)}.`, { major: cMark % 500 === 0 });

// pp marks every 100.
if (base?.pp != null && snap.pp != null && Math.floor(snap.pp / 100) > Math.floor(base.pp / 100)) {
  const mark = Math.floor(snap.pp / 100) * 100;
  stamp(`Broke ${n(mark)}pp`, `${where} First logged over ${n(mark)} at ${pp2(snap.pp)} pp, global rank ${n(snap.globalRank)}.`, { major: mark % 500 === 0 });
}
// Level ups.
if (base?.level != null && snap.level != null && snap.level > base.level) {
  stamp(`Level ${snap.level} reached`, `${where} Level ${snap.level}, ${snap.levelProgress ?? 0}% toward the next level. ${status}`);
}
// Global rank goal.
if (stats.goal && snap.globalRank != null && snap.globalRank <= stats.goal.targetGlobalRank && (base?.globalRank ?? Infinity) > stats.goal.targetGlobalRank) {
  stamp(`Quest complete: ${stats.goal.title}`, `${where} Reached global rank ${n(snap.globalRank)}. Started the hunt at ${n(stats.goal.startGlobalRank)}.`, { major: true });
  const t = stats.goal.targetGlobalRank;
  const nextT = t > 5000 ? t - 2500 : t > 1000 ? t - 1000 : Math.max(100, Math.round(t / 2));
  stats.goal = { title: `Top ${n(nextT)} global`, targetGlobalRank: nextT, startGlobalRank: snap.globalRank };
}

// ---------- bounties (top 100) ----------
const oldPlays = tp.plays;
const oldByKey = new Map(oldPlays.map((p) => [key(p), p]));
const oldTop = [...oldPlays].sort((a, b) => (b.pp ?? 0) - (a.pp ?? 0))[0];
const oldMaxPp = oldTop?.pp ?? 0;
const oldMaxSStars = Math.max(0, ...oldPlays.filter((p) => ['S', 'SH', 'X', 'XH'].includes(p.scoreRank)).map((p) => p.stars ?? 0));
const newPlays = (Array.isArray(best) ? best : best.scores ?? []).map(score).map((p) => {
  const old = oldByKey.get(key(p));
  // Keep hand-written notes and screenshots for plays that did not change.
  return old && Math.abs((old.pp ?? 0) - (p.pp ?? 0)) < 0.05 ? { ...p, notes: old.notes || '', screenshot: old.screenshot || null, date: old.date } : p;
});
if (newPlays.length) {
  newPlays.sort((a, b) => (b.pp ?? 0) - (a.pp ?? 0));
  const top = newPlays[0];
  const playLine = (p) => `${p.stars?.toFixed(2)}★, ${p.scoreRank === 'X' || p.scoreRank === 'XH' ? 'SS' : p.scoreRank} rank, ${p.accuracy.toFixed(2)}% accuracy, ${p.maxCombo}x combo${p.fc ? ' (full combo)' : ''}, ${pp2(p.pp)}pp.`;

  if (oldTop && key(top) !== key(oldTop) && top.pp > oldMaxPp) {
    stamp(`New #1 top play: ${label(top)} ${Math.round(top.pp)}pp`, `${playLine(top)} Dethroned ${shortName(oldTop)} ${pp2(oldTop.pp)}pp as the new #1 top play.`, { major: true, photo: top.screenshot });
  }
  for (let mark = Math.floor(oldMaxPp / 10) * 10 + 10; mark <= Math.floor(top.pp / 10) * 10; mark += 10) {
    if (mark > oldMaxPp) stamp(`First ${mark}pp play`, `${pp2(top.pp)}pp on ${label(top)}.`, { major: mark % 50 === 0 });
  }
  for (const p of newPlays) {
    const old = oldByKey.get(key(p));
    const fresh = !old || Math.abs((old.pp ?? 0) - (p.pp ?? 0)) >= 0.05;
    if (fresh && isSS(p) && !(old && isSS(old))) stamp(`SS on ${label(p)}`, playLine(p));
  }
  const sPlays = newPlays.filter((p) => ['S', 'SH', 'X', 'XH'].includes(p.scoreRank));
  const topS = sPlays.sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0))[0];
  if (topS && (topS.stars ?? 0) > oldMaxSStars && oldMaxSStars > 0) {
    stamp(`Highest-star S: ${label(topS)} ${topS.stars.toFixed(2)}★`, `${playLine(topS)} Highest S in the best-100, ahead of the previous high of ${oldMaxSStars.toFixed(2)}★.`);
  }
  tp.plays = newPlays.map(({ fc, passed, ...rest }) => rest);
}

// ---------- quests ----------
const passes = [...(Array.isArray(recent) ? recent : []), ...(Array.isArray(best) ? best : [])].map(score).filter((p) => p.passed && p.stars != null);
ms.records ??= { highestPassStars: 0 };
const topPass = passes.sort((a, b) => b.stars - a.stars)[0];
if (topPass && topPass.stars > (ms.records.highestPassStars ?? 0)) {
  const was = ms.records.highestPassStars;
  ms.records.highestPassStars = topPass.stars;
  ms.records.highestPassLabel = `${topPass.stars}★ ${shortName(topPass)}`;
  ms.records.highestPassDetails = label(topPass);
  stamp(`Highest-star clear: ${label(topPass)} ${topPass.stars}★ (${topPass.scoreRank}, ${topPass.accuracy.toFixed(2)}%)`,
    `New personal star high${was ? `, up from ${was}★` : ''}. ${topPass.stars} stars, ${topPass.scoreRank} rank, ${topPass.accuracy.toFixed(2)}% accuracy, ${topPass.maxCombo} combo, ${topPass.pp != null ? pp2(topPass.pp) : '–'}pp.`);
}
const bestFc = (tp.plays.length ? newPlays : []).filter((p) => p.fc).sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0))[0];
const headPlay = newPlays[0];

const stillOpen = [];
const chained = [];
for (const q of ms.open) {
  const kind = q.kind ?? (/pass/i.test(q.title) ? 'pass' : /FC/.test(q.title) ? 'fc' : 'top-pp');
  if (kind === 'pass' && ms.records.highestPassStars) {
    q.current = ms.records.highestPassStars; q.currentLabel = ms.records.highestPassLabel;
    q.details = `Highest-star clear: ${ms.records.highestPassStars}★ on ${ms.records.highestPassDetails}.`;
  } else if (kind === 'top-pp' && headPlay) {
    q.current = headPlay.pp; q.currentLabel = `${pp2(headPlay.pp)}pp ${shortName(headPlay)}`;
    q.details = `Current top play: ${pp2(headPlay.pp)}pp on ${label(headPlay)}.`;
  } else if (kind === 'fc' && bestFc) {
    q.current = bestFc.stars; q.currentLabel = `${bestFc.stars}★ ${shortName(bestFc)}`;
    q.details = `Highest-star FC in the top plays: ${bestFc.stars}★ ${isSS(bestFc) ? 'SS' : bestFc.scoreRank} on ${label(bestFc)}.`;
  }
  q.date = date;
  if (q.current >= q.target) {
    stamp(`Quest complete: ${q.title}`, q.details, { major: true });
    const step = kind === 'pass' ? 1 : kind === 'fc' ? 0.5 : 25;
    let t = Math.round((q.target + step) * 100) / 100;
    while (q.current >= t) t = Math.round((t + step) * 100) / 100;
    const unit = q.unit;
    const title = kind === 'pass' ? `First ${t}★ pass` : kind === 'fc' ? `First ${t}★ FC` : `First ${t}pp play`;
    if (!ms.open.some((o) => o.title === title)) chained.push({ ...q, id: `${kind}-${t}`, title, target: t, targetLabel: `${t}${unit}` });
  } else {
    stillOpen.push(q);
  }
}
ms.open = [...stillOpen, ...chained].map((q, i) => ({ ...q, order: i + 1 }));
ms.milestones.push(...stamps);

meta.lastUpdate = now.toISOString();
meta.lastSync = now.toISOString();
meta.source = 'osu! API v2 auto-sync';

save('stats.json', stats);
save('milestones.json', ms);
save('topPlays.json', tp);
save('meta.json', meta);

console.log(`Snapshot ${date} ${slot}: #${n(snap.globalRank)} global, #${n(snap.countryRank)} ${C}, ${snap.pp}pp.`);
console.log(stamps.length ? `New milestones:\n${stamps.map((s) => ` - ${s.title}`).join('\n')}` : 'No new milestones.');
