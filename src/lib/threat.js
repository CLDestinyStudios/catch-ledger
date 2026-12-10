// Guild threat tiers. A map's star rating is its threat level.
export const TIERS = [
  { id: 't1', min: 0, max: 2, threat: 1, rank: 'Small fry', beast: 'Pit Pests', color: '#9c8a6e', blurb: 'Warm-up fodder. Good for checking your bow string.' },
  { id: 't2', min: 2, max: 2.5, threat: 2, rank: 'Low Rank', beast: 'Field Grazers', color: '#2f7a68', blurb: 'Everyday hunts. Where the SS wall gets built.' },
  { id: 't3', min: 2.5, max: 3, threat: 3, rank: 'High Rank', beast: 'Canopy Stalkers', color: '#d4a017', blurb: 'The bread and butter of the ledger. Most carves come from here.' },
  { id: 't4', min: 3, max: 3.5, threat: 4, rank: 'Master Rank', beast: 'Ridge Wyverns', color: '#e07a3d', blurb: 'Where the big pp lives. Every clean kill here moves the total.' },
  { id: 't5', min: 3.5, max: 4.5, threat: 5, rank: 'Tempered', beast: 'Storm Drakes', color: '#c73b78', blurb: 'Frontier ground. Few hunters walk back out with an S.' },
  { id: 't6', min: 4.5, max: 5.5, threat: 6, rank: 'Arch-Tempered', beast: 'Elder Leviathans', color: '#7a4ea3', blurb: 'Clears only. Surviving counts.' },
  { id: 't7', min: 5.5, max: Infinity, threat: 7, rank: 'Apex', beast: 'Calamities', color: '#3a1d4a', blurb: 'Myth for now. The board keeps a pin warm anyway.' },
];

export const tierFor = (stars) => (stars == null ? null : TIERS.find((t) => stars >= t.min && stars < t.max) ?? TIERS.at(-1));
export const threatStars = (n) => '★'.repeat(n);

const GOOD = new Set(['S', 'SH', 'X', 'XH']);
const SS = new Set(['X', 'XH']);

export function huntingGrounds(plays) {
  const withStars = plays.filter((p) => p.stars != null);
  const tiers = TIERS.map((t) => {
    const ps = withStars.filter((p) => tierFor(p.stars).id === t.id);
    const acc = ps.length ? ps.reduce((s, p) => s + p.accuracy, 0) / ps.length : null;
    const best = [...ps].sort((a, b) => (b.pp ?? 0) - (a.pp ?? 0))[0] ?? null;
    return {
      ...t, plays: ps, count: ps.length, avgAcc: acc,
      ss: ps.filter((p) => SS.has(p.scoreRank)).length,
      s: ps.filter((p) => GOOD.has(p.scoreRank)).length,
      best, ppShare: ps.reduce((s, p) => s + (p.pp ?? 0), 0),
    };
  });
  const active = tiers.filter((t) => t.count > 0);
  const comfort = [...active].sort((a, b) => b.count - a.count)[0] ?? null;
  const frontier = active.at(-1) ?? null;
  const sharpest = active.filter((t) => t.count >= 3).sort((a, b) => b.avgAcc - a.avgAcc)[0] ?? null;
  const topStar = [...withStars].sort((a, b) => b.stars - a.stars)[0] ?? null;
  const topSStar = withStars.filter((p) => GOOD.has(p.scoreRank)).sort((a, b) => b.stars - a.stars)[0] ?? null;
  const topSS = withStars.filter((p) => SS.has(p.scoreRank)).sort((a, b) => b.stars - a.stars)[0] ?? null;
  const avgStars = withStars.length ? withStars.reduce((s, p) => s + p.stars, 0) / withStars.length : null;
  const next = frontier ? TIERS.find((t) => t.threat === frontier.threat + 1) : null;
  return { tiers, active, comfort, frontier, sharpest, topStar, topSStar, topSS, avgStars, next, total: withStars.length };
}

// Fine-grained histogram, 0.25★ buckets.
export function starBuckets(plays, step = 0.25) {
  const st = plays.map((p) => p.stars).filter((s) => s != null);
  if (!st.length) return [];
  const lo = Math.floor(Math.min(...st) / step) * step, hi = Math.floor(Math.max(...st) / step) * step;
  const out = [];
  for (let b = lo; b <= hi + 1e-9; b += step) {
    const from = Math.round(b * 100) / 100;
    out.push({ from, to: from + step, count: st.filter((s) => s >= from - 1e-9 && s < from + step - 1e-9).length });
  }
  return out;
}
