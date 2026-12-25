// The four modes, in color order: red, white, black, yellow.
export const MODES = [
  { id: 'fruits', slug: 'catch', name: 'Catch', theme: '#a90d24', hits: 'Fruit caught' },
  { id: 'osu', slug: 'standard', name: 'Standard', theme: '#eaf1f8', hits: 'Circles hit' },
  { id: 'mania', slug: 'mania', name: 'Mania', theme: '#0b0912', hits: 'Notes hit' },
  { id: 'taiko', slug: 'taiko', name: 'Taiko', theme: '#f8bb0a', hits: 'Drum hits' },
];
export const modeById = (id) => MODES.find((m) => m.id === id) ?? MODES[0];
export const modeBySlug = (slug) => MODES.find((m) => m.slug === slug) ?? null;

// Star bands. Difficulty means different things per mode, so the cut points move
// while the names stay the same.
const NAMES = ['Spark', 'Petal', 'Thorn', 'Blade', 'Tempest', 'Eclipse', 'Nightfall'];
const BLURBS = {
  low: 'Warm-up maps. Nothing here should take your combo.',
  mid: 'Comfortable ground. This is where clean accuracy gets built.',
  high: 'Where the pp starts paying properly.',
  edge: 'The edge of what you can pass. Surviving counts.',
};
const CUTS = {
  fruits: [2, 2.5, 3, 3.5, 4.5, 5.5],
  osu: [3, 4, 4.75, 5.5, 6.25, 7],
  taiko: [1, 1.75, 2.5, 3.5, 4.5, 5.5],
  mania: [1, 1.75, 2.5, 3.25, 4, 5],
};
export function bandsFor(mode) {
  const cuts = CUTS[mode] ?? CUTS.fruits;
  return NAMES.map((name, i) => ({
    name, level: i + 1, min: i === 0 ? 0 : cuts[i - 1], max: cuts[i] ?? Infinity,
    blurb: i < 1 ? BLURBS.low : i < 3 ? BLURBS.mid : i < 5 ? BLURBS.high : BLURBS.edge,
  }));
}
export const bandFor = (mode, stars) => (stars == null ? null : bandsFor(mode).find((b) => stars >= b.min && stars < b.max));

const SS = new Set(['X', 'XH']);
const GOOD = new Set(['S', 'SH', 'X', 'XH']);
export const isSS = (p) => SS.has(p.scoreRank);
export const isS = (p) => GOOD.has(p.scoreRank);

export function starReport(mode, plays) {
  const ps = plays.filter((p) => p.stars != null);
  const byStars = [...ps].sort((a, b) => b.stars - a.stars);
  const bands = bandsFor(mode).map((b) => {
    const inBand = ps.filter((p) => p.stars >= b.min && p.stars < b.max);
    return {
      ...b, count: inBand.length,
      acc: inBand.length ? inBand.reduce((s, p) => s + p.accuracy, 0) / inBand.length : null,
      ss: inBand.filter(isSS).length, s: inBand.filter(isS).length,
      best: [...inBand].sort((a, c) => (c.pp ?? 0) - (a.pp ?? 0))[0] ?? null,
    };
  });
  const used = bands.filter((b) => b.count);
  return {
    total: ps.length, bands, used,
    home: [...used].sort((a, b) => b.count - a.count)[0] ?? null,
    next: used.length ? bands[used.at(-1).level] ?? null : null,
    hardest: byStars[0] ?? null,
    hardestS: byStars.find(isS) ?? null,
    hardestSS: byStars.find(isSS) ?? null,
    avg: ps.length ? ps.reduce((s, p) => s + p.stars, 0) / ps.length : null,
  };
}
