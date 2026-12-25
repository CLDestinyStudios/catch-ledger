// Catch Ledger auto-sync, all four osu! modes.
// For each mode: pulls the profile from the osu! API v2, writes a snapshot, refreshes
// the best-100 plays and stamps milestones. Catch also advances its open missions.
// Then it checks the campaign (data/campaign.json): 5 digits in every mode.
//
// Catch keeps its original files (stats.json, topPlays.json). The other three live in
// data/modes/<ruleset>.json. Milestones are shared: no "mode" on one means catch.
//
// Env:
//   OSU_CLIENT_ID, OSU_CLIENT_SECRET  – from https://osu.ppy.sh/home/account/edit#oauth
//   OSU_USER                          – username or numeric user id
//   SYNC_FIXTURE (optional)           – folder with <ruleset>/user.json, best.json, recent.json for offline testing
//   SYNC_NOW (optional)               – ISO timestamp to pretend "now" is (testing)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = (n) => join(ROOT, 'data', n);
const load = (n) => JSON.parse(readFileSync(file(n), 'utf8'));
const save = (n, v) => writeFileSync(file(n), JSON.stringify(v, null, 1) + '\n');

const listOf = (r) => (Array.isArray(r) ? r : r?.scores ?? []);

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

async function api(path, tok, body) {
  const res = await fetch(API + path, {
    ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    headers: { Authorization: `Bearer ${tok}`, Accept: 'application/json', 'x-api-version': '20240529', ...(body ? { 'Content-Type': 'application/json' } : {}) },
  });
  if (!res.ok) throw new Error(`osu! API ${path} failed: HTTP ${res.status}`);
  return res.json();
}

let tok = null;
async function fetchMode(mode) {
  if (process.env.SYNC_FIXTURE) {
    const f = (n) => JSON.parse(readFileSync(join(process.env.SYNC_FIXTURE, mode, n), 'utf8'));
    return { user: f('user.json'), best: f('best.json'), recent: f('recent.json') };
  }
  for (const k of ['OSU_CLIENT_ID', 'OSU_CLIENT_SECRET', 'OSU_USER']) if (!process.env[k]) throw new Error(`Missing ${k}. Add it as a GitHub Actions secret.`);
  tok ??= await token();
  const who = String(process.env.OSU_USER).trim();
  const ref = /^\d+$/.test(who) ? who : `@${who}`;
  const user = await api(`/users/${encodeURIComponent(ref)}/${mode}`, tok);
  const best = await api(`/users/${user.id}/scores/best?mode=${mode}&limit=100`, tok);
  const recent = await api(`/users/${user.id}/scores/recent?mode=${mode}&limit=100&include_fails=0`, tok);
  await addModStars([...listOf(best), ...listOf(recent)], mode);
  return { user, best, recent };
}

// osu! lists a map's star rating without mods. DT, HR and friends change it, so ask for the
// real one and remember it (data/starCache.json) instead of asking again every sync.
const STAR_NEUTRAL = new Set(['CL', 'HD', 'NF', 'SD', 'PF', 'SO', 'BL', 'NS', 'MU', 'AC', 'TD']);
const starCache = existsSync(file('starCache.json')) ? load('starCache.json') : {};
async function addModStars(scores, mode) {
  for (const s of scores) {
    const mods = (s.mods ?? []).map((m) => (typeof m === 'string' ? { acronym: m } : m)).filter((m) => !STAR_NEUTRAL.has(m.acronym));
    if (!mods.length || !s.beatmap?.id) continue;
    const k = `${mode}|${s.beatmap.id}|${mods.map((m) => m.acronym + (m.settings ? JSON.stringify(m.settings) : '')).sort().join('+')}`;
    if (starCache[k] == null && !process.env.SYNC_FIXTURE) {
      try {
        const r = await api(`/beatmaps/${s.beatmap.id}/attributes`, tok, { ruleset: mode, mods });
        if (r.attributes?.star_rating != null) starCache[k] = Math.round(r.attributes.star_rating * 100) / 100;
      } catch (e) { console.error(`No modded stars for ${k}: ${e.message}`); }
    }
    if (starCache[k] != null) s.moddedStars = starCache[k];
  }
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
    stars: s.moddedStars ?? (bm.difficulty_rating != null ? Math.round(bm.difficulty_rating * 100) / 100 : null),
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

const isS = (p) => isSS(p) || p.scoreRank === 'S' || p.scoreRank === 'SH';

const MODES = [
  { id: 'fruits', name: 'Catch' },
  { id: 'osu', name: 'Standard' },
  { id: 'taiko', name: 'Taiko' },
  { id: 'mania', name: 'Mania' },
];

// ---------- shared state ----------
const { date, slot } = slotFor(now);
const where = `${SLOT_WORD[slot]} API sync.`;
const ms = load('milestones.json');
const campaign = load('campaign.json');
const stamps = [];
let order = Math.max(0, ...ms.milestones.filter((m) => m.date === date && m.slot === slot).map((m) => m.order ?? 0));

// Never stamp the same title twice in one mode. Catch stamps carry no "mode".
function stampFor(mode) {
  const tag = mode === 'fruits' ? undefined : mode;
  return (title, details, extra = {}) => {
    if ([...ms.milestones, ...stamps].some((m) => m.title === title && m.mode === tag)) return;
    stamps.push({ date, slot, order: ++order, ...(tag ? { mode: tag } : {}), title, details, photo: null, ...extra });
  };
}

// Highest round mark crossed on the way up.
function crossed(oldV, newV, step) {
  if (oldV == null || newV == null || newV >= oldV) return null;
  const mark = Math.floor((oldV - 1) / step) * step; // first mark below the old rank
  if (newV > mark) return null;
  let m = mark; while (m - step >= newV) m -= step;
  return m || null;
}
// Far from the top a round mark is a bigger number, so stamps stay worth something.
const rankStep = (r) => (r > 100000 ? 10000 : r > 20000 ? 5000 : r > 10000 ? 1000 : 500);
const countryStep = (r) => (r > 10000 ? 5000 : r > 2000 ? 500 : 100);

function snapshotOf(user) {
  const st = user.statistics ?? {};
  return {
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
}

// osu! hands back its own daily rank line (about 90 days). Keep it by date so it grows past that.
function mergeRankHistory(old, user) {
  const data = user.rank_history?.data ?? [];
  const map = new Map((old ?? []).map((h) => [h.date, h.rank]));
  data.forEach((rank, i) => {
    if (!rank) return; // 0 = unranked that day
    const d = new Date(now.getTime() - (data.length - 1 - i) * 864e5).toISOString().slice(0, 10);
    map.set(d, rank);
  });
  return [...map].sort((a, b) => a[0].localeCompare(b[0])).map(([d, rank]) => ({ date: d, rank }));
}

// ---------- one mode ----------
// store: { snapshots, plays, ... }. Mutated in place. Returns true if anything moved.
function syncMode(mode, { user, best }, store) {
  const stamp = stampFor(mode.id);
  const country = user.country_code ?? store.country ?? 'US';
  const snap = snapshotOf(user);
  const snaps = [...(store.snapshots ?? [])].sort(byEntry);
  const prev = snaps.at(-1) ?? null;
  store.rankHistory = mergeRankHistory(store.rankHistory, user);
  if (user.rank_highest?.rank) store.peak = { rank: user.rank_highest.rank, date: (user.rank_highest.updated_at ?? '').slice(0, 10) || null };

  const unchanged = prev && prev.playCount === snap.playCount && prev.pp === snap.pp && prev.globalRank === snap.globalRank;
  const firstPlays = !store.playsSynced;
  if (unchanged && !firstPlays) return { snap: prev, country, newPlays: null, changed: false };

  // Replace a snapshot already in this date+slot, else append.
  const same = snaps.findIndex((s) => s.date === date && (s.slot ?? null) === slot);
  if (same >= 0) snaps[same] = snap; else snaps.push(snap);
  store.snapshots = snaps.sort(byEntry);
  // Compare against the last snapshot from before this slot.
  const base = [...store.snapshots].filter((s) => byEntry(s, snap) < 0).at(-1) ?? null;
  const status = `Global rank ${n(snap.globalRank)}, ${country} rank ${n(snap.countryRank)}, ${snap.pp != null ? pp2(snap.pp) : '–'} pp.`;

  const gMark = crossed(base?.globalRank, snap.globalRank, rankStep(snap.globalRank ?? 0));
  if (gMark) stamp(`Broke top ${n(gMark)} global`, `${where} ${status}`, { major: mode.id === 'fruits' ? gMark % 1000 === 0 || gMark <= 10000 : gMark % 50000 === 0 || gMark <= 50000 });
  const cMark = crossed(base?.countryRank, snap.countryRank, countryStep(snap.countryRank ?? 0));
  if (cMark) stamp(`Broke top ${n(cMark)} ${country}`, `${where} Country rank ${n(snap.countryRank)}.`, { major: cMark % 500 === 0 && cMark <= 1000 });
  if (base?.pp != null && snap.pp != null && Math.floor(snap.pp / 100) > Math.floor(base.pp / 100)) {
    const mark = Math.floor(snap.pp / 100) * 100;
    stamp(`Broke ${n(mark)}pp`, `${where} First logged over ${n(mark)} at ${pp2(snap.pp)} pp, global rank ${n(snap.globalRank)}.`, { major: mark % 500 === 0 });
  }
  if (base?.level != null && snap.level != null && snap.level > base.level) {
    stamp(`Level ${snap.level} reached`, `${where} Level ${snap.level}, ${snap.levelProgress ?? 0}% toward the next level. ${status}`);
  }

  // ---- best 100 ----
  const oldPlays = store.plays ?? [];
  const oldByKey = new Map(oldPlays.map((p) => [key(p), p]));
  const oldTop = [...oldPlays].sort((a, b) => (b.pp ?? 0) - (a.pp ?? 0))[0];
  const oldMaxPp = oldTop?.pp ?? 0;
  const oldMaxS = Math.max(0, ...oldPlays.filter(isS).map((p) => p.stars ?? 0));
  const newPlays = listOf(best).map(score).map((p) => {
    const old = oldByKey.get(key(p));
    // Keep hand-written notes and screenshots for plays that did not change.
    return old && Math.abs((old.pp ?? 0) - (p.pp ?? 0)) < 0.05 ? { ...p, notes: old.notes || '', screenshot: old.screenshot || null, date: old.date } : p;
  }).sort((a, b) => (b.pp ?? 0) - (a.pp ?? 0));

  if (newPlays.length && !firstPlays) {
    const top = newPlays[0];
    const line = (p) => `${p.stars?.toFixed(2)}★, ${isSS(p) ? 'SS' : p.scoreRank} rank, ${p.accuracy.toFixed(2)}% accuracy, ${p.maxCombo}x combo${p.fc ? ' (full combo)' : ''}, ${pp2(p.pp)}pp.`;
    if (oldTop && key(top) !== key(oldTop) && top.pp > oldMaxPp) {
      stamp(`New #1 top play: ${label(top)} ${Math.round(top.pp)}pp`, `${line(top)} Dethroned ${shortName(oldTop)} ${pp2(oldTop.pp)}pp as the new #1 top play.`, { major: true, photo: top.screenshot });
    }
    const ppMark = Math.floor(top.pp / 10) * 10; // only the highest one crossed
    if (ppMark > oldMaxPp) stamp(`First ${ppMark}pp play`, `${pp2(top.pp)}pp on ${label(top)}.`, { major: ppMark % 50 === 0 });
    for (const p of newPlays) {
      const old = oldByKey.get(key(p));
      const fresh = !old || Math.abs((old.pp ?? 0) - (p.pp ?? 0)) >= 0.05;
      if (fresh && isSS(p) && !(old && isSS(old))) stamp(`SS on ${label(p)}`, line(p));
    }
    const topS = newPlays.filter(isS).sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0))[0];
    if (topS && (topS.stars ?? 0) > oldMaxS && oldMaxS > 0) {
      stamp(`Highest-star S: ${label(topS)} ${topS.stars.toFixed(2)}★`, `${line(topS)} Highest S in the best-100, ahead of the previous high of ${oldMaxS.toFixed(2)}★.`);
    }
  }
  if (newPlays.length) store.plays = newPlays.map(({ fc, passed, ...rest }) => rest);
  store.playsSynced = true;
  return { snap, country, newPlays, changed: true };
}

// ---------- catch missions ----------
function advanceMissions({ best, recent }, plays) {
  const stamp = stampFor('fruits');
  const passes = [...listOf(recent), ...listOf(best)].map(score).filter((p) => p.passed && p.stars != null);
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
  const bestFc = plays.filter((p) => p.fc).sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0))[0];
  const headPlay = plays[0];

  const stillOpen = [], chained = [];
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
      stamp(`Mission complete: ${q.title}`, q.details, { major: true });
      const step = kind === 'pass' ? 1 : kind === 'fc' ? 0.5 : 25;
      let t = Math.round((q.target + step) * 100) / 100;
      while (q.current >= t) t = Math.round((t + step) * 100) / 100;
      const title = kind === 'pass' ? `First ${t}★ pass` : kind === 'fc' ? `First ${t}★ FC` : `First ${t}pp play`;
      if (!ms.open.some((o) => o.title === title)) chained.push({ ...q, id: `${kind}-${t}`, title, target: t, targetLabel: `${t}${q.unit}` });
    } else stillOpen.push(q);
  }
  ms.open = [...stillOpen, ...chained].map((q, i) => ({ ...q, order: i + 1 }));
}

// ---------- run ----------
mkdirSync(file('modes'), { recursive: true });
const meta = load('meta.json');
const failed = [];
const starsBefore = JSON.stringify(starCache);
let changed = false;
const ranks = {};

for (const mode of MODES) {
  const isCatch = mode.id === 'fruits';
  const path = `modes/${mode.id}.json`;
  const stats = isCatch ? load('stats.json') : null;
  const tp = isCatch ? load('topPlays.json') : null;
  const store = isCatch
    ? { country: stats.country, snapshots: stats.snapshots, rankHistory: stats.rankHistory, peak: stats.peak, plays: tp.plays, playsSynced: true }
    : existsSync(file(path)) ? load(path) : { snapshots: [], plays: [], playsSynced: false };
  try {
    const data = await fetchMode(mode.id);
    const r = syncMode(mode, data, store);
    ranks[mode.id] = r.snap.globalRank;
    if (isCatch) {
      if (r.changed) {
        advanceMissions(data, r.newPlays ?? []);
        tp.plays = store.plays;
        save('topPlays.json', tp);
      }
      save('stats.json', { ...stats, country: r.country, peak: store.peak, rankHistory: store.rankHistory, snapshots: store.snapshots });
    } else save(path, store);
    changed ||= r.changed;
    console.log(`${mode.name}: #${n(r.snap.globalRank)} global, #${n(r.snap.countryRank)} ${r.country}, ${r.snap.pp}pp${r.changed ? '' : ' (no change)'}`);
  } catch (e) {
    failed.push(mode.name);
    console.error(`${mode.name} failed: ${e.message}`);
  }
}

// ---------- campaign: 5 digits in every mode ----------
const inGoal = (id) => ranks[id] != null && ranks[id] <= campaign.target;
for (const mode of MODES) {
  const c = campaign.modes[mode.id];
  if (!c || c.reached || !inGoal(mode.id)) continue;
  c.reached = date;
  if (c.startRank > campaign.target) stampFor(mode.id)(`5 digits in ${mode.name}`, `${where} Global rank ${n(ranks[mode.id])}, up from ${n(c.startRank)} when the climb started.`, { major: true });
  changed = true;
}
// Ranks slide while a mode sits idle, so all four have to hold at the same time.
if (!campaign.completed && MODES.every((m) => inGoal(m.id))) {
  campaign.completed = date;
  stampFor('fruits')('Mission complete: 5 digits in every mode', `${where} ${MODES.map((m) => `${m.name} ${n(ranks[m.id])}`).join(', ')}.`, { major: true, all: true });
  changed = true;
}

if (JSON.stringify(starCache) !== starsBefore) save('starCache.json', starCache);
if (changed) {
  ms.milestones.push(...stamps);
  meta.lastUpdate = now.toISOString();
  meta.lastSync = now.toISOString();
  meta.source = 'osu! API v2 auto-sync';
  save('milestones.json', ms);
  save('campaign.json', campaign);
  save('meta.json', meta);
}
console.log(stamps.length ? `New milestones:\n${stamps.map((s) => ` - ${s.mode ?? 'fruits'}: ${s.title}`).join('\n')}` : 'No new milestones.');
if (failed.length) { console.error(`Could not sync: ${failed.join(', ')}. The rest was saved.`); process.exitCode = 1; }
