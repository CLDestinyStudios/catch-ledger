import { MODES, starReport } from './modes.js';

// Turns the raw data files into everything the page renders.
// A missing number is "not recorded", never zero.

const SLOT_ORDER = { morning: 0, undefined: 1, evening: 2, night: 3 };
const SLOT_SHORT = { morning: 'AM', evening: 'PM', night: 'night' };

export const fmtInt = (v) => (v == null ? '–' : Math.round(v).toLocaleString('en-US'));
export const fmtPp = (v) => (v == null ? '–' : v.toLocaleString('en-US', { maximumFractionDigits: 2 }));
export const fmtAcc = (v) => (v == null ? '–' : `${v.toFixed(2)}%`);
export function fmtDuration(sec) {
  if (sec == null) return '–';
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
  return [d && `${d}d`, (d || h) && `${h}h`, `${m}m`].filter(Boolean).join(' ');
}
const parse = (iso) => new Date(`${iso}T12:00:00`);
export const fmtDate = (iso) => parse(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
export const fmtShort = (iso) => parse(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const entryLabel = (e) => `${fmtDate(e.date)}${e.slot ? `, ${SLOT_SHORT[e.slot] ?? e.slot}` : ''}`;
export const byEntry = (a, b) => a.date.localeCompare(b.date) || (SLOT_ORDER[a.slot] ?? 1) - (SLOT_ORDER[b.slot] ?? 1);
export const splitMap = (map) => { const i = map.indexOf(' — '); return i < 0 ? ['', map] : [map.slice(0, i), map.slice(i + 3)]; };
export const songOf = (p) => splitMap(p.map)[1];

const HOUR = { morning: 9, evening: 17, night: 23 };
const stamp = (e) => parse(e.date).getTime() + ((HOUR[e.slot] ?? 12) - 12) * 3600e3;

// Places lost per day while a mode sits idle: the median daily slip over the last month.
function idleSlip(history) {
  const last = history.slice(-31);
  const slips = last.slice(1).map((h, i) => h.rank - last[i].rank).filter((d) => d > 0).sort((a, b) => a - b);
  return slips.length >= 5 ? slips[Math.floor(slips.length / 2)] : null;
}
function biggestJump(history) {
  let best = null;
  history.slice(1).forEach((h, i) => { const gain = history[i].rank - h.rank; if (gain > 0 && (!best || gain > best.gain)) best = { gain, date: h.date }; });
  return best;
}

// The ladder from the starting rank down to the goal.
function rungs(start, target) {
  if (start <= target) return [];
  const step = start > 400000 ? 100000 : 50000;
  const out = [];
  for (let r = Math.floor((start - 1) / step) * step; r > target + 1; r -= step) out.push(r);
  return [...out, target];
}

function climbFor(campaign, id, rank) {
  const c = campaign.modes[id];
  const { target } = campaign;
  const steps = rungs(c.startRank, target);
  const inside = rank != null && rank <= target;
  const segs = steps.map((to, i) => {
    const from = i === 0 ? c.startRank : steps[i - 1];
    return { from, to, fill: rank == null ? 0 : Math.max(0, Math.min(1, (from - rank) / (from - to))) };
  });
  return {
    target, start: c.startRank, startPp: c.startPp, rank, inside,
    heldFromStart: c.startRank <= target,
    left: rank == null || inside ? 0 : rank - target,
    cushion: inside ? target - rank : 0,
    closed: rank == null ? 0 : c.startRank - rank,
    segs, next: segs.find((s) => s.fill < 1) ?? null,
  };
}

function missionProgress(q) {
  const pct = q.target ? Math.max(0, Math.min(100, (q.current / q.target) * 100)) : 0;
  return { ...q, pct, reached: q.current >= q.target };
}

function buildMode(mode, store, campaign, milestones, open, country) {
  const snapshots = [...(store.snapshots ?? [])].sort(byEntry);
  const latest = snapshots.at(-1) ?? null;
  const prev = snapshots.at(-2) ?? null;
  const history = [...(store.rankHistory ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const plays = [...(store.plays ?? [])].sort((a, b) => (b.pp ?? -1) - (a.pp ?? -1));
  const done = milestones.filter((m) => m.all || (m.mode ?? 'fruits') === mode.id)
    .sort((a, b) => byEntry(b, a) || (b.order ?? 0) - (a.order ?? 0));
  const climb = climbFor(campaign, mode.id, latest?.globalRank ?? null);

  // Rank line: osu!'s own daily line, plus anything logged here before it begins.
  const firstDay = history[0]?.date ?? '9999';
  const rankPoints = [
    ...snapshots.filter((s) => s.date < firstDay && s.globalRank != null).map((s) => ({ t: stamp(s), v: s.globalRank, label: entryLabel(s) })),
    ...history.map((h) => ({ t: parse(h.date).getTime(), v: h.rank, label: fmtDate(h.date) })),
  ];
  if (latest?.globalRank != null && rankPoints.length && rankPoints.at(-1).v !== latest.globalRank) {
    rankPoints.push({ t: Math.max(stamp(latest), rankPoints.at(-1).t + 1), v: latest.globalRank, label: entryLabel(latest) });
  }
  const line = (k) => snapshots.filter((s) => typeof s[k] === 'number').map((s) => ({ t: stamp(s), v: s[k], label: entryLabel(s) }));

  const d = (k) => (latest?.[k] == null || prev?.[k] == null ? null : latest[k] - prev[k]);
  const missions = [];
  if (climb.next && climb.next.to !== climb.target) {
    missions.push({
      id: 'rung', title: `Break ${fmtInt(climb.next.to)}`, pct: climb.next.fill * 100,
      details: `Next cut on the way to 5 digits. ${fmtInt(climb.rank - climb.next.to)} places to go.`,
      now: `#${fmtInt(climb.rank)}`, goal: `#${fmtInt(climb.next.to)}`,
    });
  }
  if (mode.id === 'fruits') {
    open.map(missionProgress).sort((a, b) => a.order - b.order)
      .forEach((q) => missions.push({ id: q.id, title: q.title, pct: q.pct, details: q.details, now: q.currentLabel, goal: q.targetLabel }));
  }

  return {
    ...mode, country, snapshots, latest, prev, history, plays, climb, missions, milestones: done,
    peak: store.peak ?? null, slip: idleSlip(history), jump: biggestJump(history),
    recentMilestones: latest ? done.filter((m) => m.date >= latest.date) : [],
    delta: { globalRank: d('globalRank') == null ? null : -d('globalRank'), countryRank: d('countryRank') == null ? null : -d('countryRank'), pp: d('pp'), accuracy: d('accuracy'), playCount: d('playCount'), playTimeSeconds: d('playTimeSeconds') },
    lines: { rank: rankPoints, pp: line('pp'), accuracy: line('accuracy'), playCount: line('playCount') },
    stars: starReport(mode.id, plays),
  };
}

export function buildJournal({ stats, topPlays, modes, milestones, campaign, gallery, meta }) {
  const stores = { fruits: { ...stats, plays: topPlays.plays }, ...modes };
  const list = MODES.map((m) => buildMode(m, stores[m.id] ?? {}, campaign, milestones.milestones ?? [], milestones.open ?? [], stats.country ?? 'US'));
  const inside = list.filter((m) => m.climb.inside);
  return {
    meta: meta ?? {}, campaign, modes: list, byId: Object.fromEntries(list.map((m) => [m.id, m])),
    inside: inside.length, outside: list.filter((m) => !m.climb.inside),
    left: list.reduce((s, m) => s + m.climb.left, 0),
    gallery: [...(gallery.items ?? [])].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
  };
}
