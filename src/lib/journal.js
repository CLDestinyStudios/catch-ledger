import { huntingGrounds, tierFor } from './threat.js';

// Turns the raw data files into everything the board renders.
// Rule carried over from the original: a missing number is "not recorded", never zero.

const SLOT_ORDER = { morning: 0, undefined: 1, evening: 2, night: 3 };
const SLOT_SHORT = { morning: 'AM', evening: 'PM', night: 'Night' };

export const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export const fmtInt = (v) => (v == null ? '–' : Math.round(v).toLocaleString('en-US'));
export const fmtPp = (v) => (v == null ? '–' : v.toLocaleString('en-US', { maximumFractionDigits: 2 }));
export const fmtAcc = (v) => (v == null ? '–' : `${v.toFixed(2)}%`);
export const fmtPct = (v) => `${(Math.round(v * 10) / 10).toFixed(1)}%`;

export function fmtDuration(sec) {
  if (sec == null) return '–';
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
  return [d && `${d}d`, (d || h) && `${h}h`, `${m}m`].filter(Boolean).join(' ');
}

const parseDate = (iso) => new Date(`${iso}T12:00:00`);
export const fmtDate = (iso) => parseDate(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
export const fmtShort = (iso) => parseDate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const fmtMd = (iso) => { const d = parseDate(iso); return `${d.getMonth() + 1}/${d.getDate()}`; };
export const entryLabel = (e) => `${fmtDate(e.date)}${e.slot ? ` · ${SLOT_SHORT[e.slot] ?? e.slot}` : ''}`;
export const chartLabel = (e) => `${fmtMd(e.date)}${e.slot ? ` ${SLOT_SHORT[e.slot] ?? e.slot}` : ''}`;

export const byEntry = (a, b) => a.date.localeCompare(b.date) || (SLOT_ORDER[a.slot] ?? 1) - (SLOT_ORDER[b.slot] ?? 1);

export function rankSeal(rank) {
  if (rank == null) return { letter: '–', name: 'Unranked' };
  if (rank <= 10) return { letter: 'SS', name: 'Mythic' };
  if (rank <= 100) return { letter: 'S', name: 'Champion' };
  if (rank <= 1000) return { letter: 'A', name: 'Adept' };
  if (rank <= 10000) return { letter: 'B', name: 'Hunter' };
  if (rank <= 50000) return { letter: 'C', name: 'Scout' };
  return { letter: 'D', name: 'Recruit' };
}

// Next round mark above the current rank: every 500 globally, every 100 in-country.
export function nextMark(rank, step) {
  if (rank == null || rank <= step) return null;
  const mark = Math.floor((rank - 1) / step) * step;
  return { mark, places: rank - mark };
}

export function goalProgress(goal, rank) {
  if (!goal) return null;
  const span = goal.startGlobalRank - goal.targetGlobalRank;
  if (rank == null) return { ...goal, pct: null, bar: 0, closed: null, remaining: null };
  const closed = goal.startGlobalRank - rank;
  const remaining = rank - goal.targetGlobalRank;
  const pct = span === 0 ? (rank <= goal.targetGlobalRank ? 100 : 0) : (closed / span) * 100;
  return { ...goal, rank, pct, bar: Math.max(0, Math.min(100, pct)), closed, remaining, reached: rank <= goal.targetGlobalRank };
}

export function questProgress(q) {
  const pct = q.target ? (q.current / q.target) * 100 : 0;
  const reached = q.current >= q.target;
  return { ...q, pct, bar: Math.max(0, Math.min(100, pct)), reached, percentLabel: reached ? 'Reached' : `${Math.floor(pct * 10) / 10}%`.replace('.0%', '%') };
}

const delta = (a, b) => (a == null || b == null ? null : a - b);

export function buildJournal({ stats, milestones, topPlays, gallery, meta }) {
  const snapshots = [...(stats.snapshots ?? [])].sort(byEntry);
  const latest = snapshots.at(-1) ?? null;
  const prev = snapshots.at(-2) ?? null;
  const first = snapshots[0] ?? null;
  const done = [...(milestones.milestones ?? [])].sort((a, b) => byEntry(b, a) || (b.order ?? 0) - (a.order ?? 0));
  const open = [...(milestones.open ?? [])].map(questProgress).sort((a, b) => a.order - b.order);
  const plays = [...(topPlays.plays ?? [])].sort((a, b) => (b.pp ?? -1) - (a.pp ?? -1) || b.date.localeCompare(a.date));
  const shots = [...(gallery.items ?? [])].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const journalStart = done.find((m) => /journal started/i.test(m.title))?.date ?? null;

  const d = (k) => delta(latest?.[k], prev?.[k]);
  const deltas = latest && prev ? {
    globalRank: delta(prev.globalRank, latest.globalRank), // positive = climbed
    countryRank: delta(prev.countryRank, latest.countryRank),
    pp: d('pp'), accuracy: d('accuracy'), playCount: d('playCount'), playTimeSeconds: d('playTimeSeconds'),
    level: latest.level != null && prev.level != null ? (latest.level + (latest.levelProgress ?? 0) / 100) - (prev.level + (prev.levelProgress ?? 0) / 100) : null,
    rankedScore: d('rankedScore'), totalScore: d('totalScore'), totalHits: d('totalHits'),
  } : {};

  // "Today" = change against the last snapshot on an earlier date.
  const earlier = latest ? [...snapshots].reverse().find((s) => s.date < latest.date && s.globalRank != null) : null;
  const placesToday = latest?.globalRank != null && earlier ? earlier.globalRank - latest.globalRank : null;

  const recentCutoff = latest ? latest.date : null;
  const recent = done.filter((m) => recentCutoff && m.date >= recentCutoff);

  return {
    meta: meta ?? {},
    country: stats.country ?? 'US',
    snapshots, latest, prev, first, journalStart,
    goal: goalProgress(stats.goal, latest?.globalRank ?? null),
    deltas, placesToday,
    milestones: done, openQuests: open, recentMilestones: recent,
    plays, gallery: shots,
  };
}

// Facts Miso is allowed to talk about.
export function misoContext(j) {
  const l = j.latest ?? {};
  const sinceStart = j.first?.globalRank != null && l.globalRank != null ? j.first.globalRank - l.globalRank : null;
  const closest = j.openQuests.filter((q) => !q.reached).sort((a, b) => b.pct - a.pct)[0] ?? null;
  const [p1, p2] = j.plays;
  const short = (p) => (p ? { name: p.map.split(' — ').pop(), pp: p.pp, stars: p.stars } : null);
  return {
    country: j.country,
    globalRank: num(l.globalRank), countryRank: num(l.countryRank), pp: num(l.pp),
    accuracy: num(l.accuracy), playCount: num(l.playCount),
    placesSinceStart: sinceStart, sinceWhen: j.first ? fmtShort(j.first.date) : null,
    placesToday: j.placesToday,
    nextGlobalMark: nextMark(l.globalRank, 500), nextCountryMark: nextMark(l.countryRank, 100),
    goalTitle: j.goal?.title ?? null, goalRemaining: j.goal?.remaining ?? null,
    closestQuest: closest, openQuests: j.openQuests,
    topPlay: short(p1), secondPlay: short(p2),
    bountyCount: j.plays.length,
    ssGrades: l.grades ? (l.grades.ss ?? 0) + (l.grades.ssh ?? 0) : null,
    recentSs: j.plays.filter((p) => p.scoreRank === 'X' || p.scoreRank === 'XH').filter((p) => p.date === l.date).map((p) => p.map.split(' — ').pop()),
    recentMilestones: j.recentMilestones,
    galleryCount: j.gallery.length,
    // guild extras
    level: num(l.level), levelProgress: num(l.levelProgress),
    ppGain: j.deltas.pp ?? null, playsGain: j.deltas.playCount ?? null, rankGain: j.deltas.globalRank ?? null,
    accGain: j.deltas.accuracy ?? null,
    reports: j.snapshots.length,
    daysHunting: j.first && l.date ? Math.round((new Date(l.date) - new Date(j.first.date)) / 864e5) : null,
    grades: l.grades ?? null,
    playTimeHours: l.playTimeSeconds != null ? Math.round(l.playTimeSeconds / 3600) : null,
    totalHits: num(l.totalHits),
    maxCombo: num(l.maxCombo),
    grounds: (() => {
      const g = huntingGrounds(j.plays);
      return {
        comfort: g.comfort ? { rank: g.comfort.rank, beast: g.comfort.beast, count: g.comfort.count } : null,
        frontier: g.topStar ? { stars: g.topStar.stars, name: g.topStar.map.split(' — ').pop(), rank: tierFor(g.topStar.stars).rank } : null,
        topSS: g.topSS ? { stars: g.topSS.stars, name: g.topSS.map.split(' — ').pop() } : null,
        topS: g.topSStar ? { stars: g.topSStar.stars, name: g.topSStar.map.split(' — ').pop() } : null,
        avgStars: g.avgStars,
        next: g.next ? { rank: g.next.rank, beast: g.next.beast, min: g.next.min } : null,
        highTierKills: g.tiers.filter((t) => t.threat >= 4).reduce((a, t) => a + t.count, 0),
        total: g.total,
        sharpest: g.sharpest ? { rank: g.sharpest.rank, acc: g.sharpest.avgAcc } : null,
      };
    })(),
  };
}
