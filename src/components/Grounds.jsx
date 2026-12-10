import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtAcc, fmtPp, fmtDate } from '../lib/journal.js';
import { TIERS, huntingGrounds, starBuckets, tierFor, threatStars } from '../lib/threat.js';
import { Pin, SectionHead } from './Bits.jsx';

const GRADE_COLOR = { X: '#d4a017', XH: '#d4a017', S: '#ff66aa', SH: '#ff66aa', A: '#e07a3d', B: '#8a6232', C: '#6d5a48', D: '#6d5a48' };
const GRADE_NAME = { X: 'SS', XH: 'SS', S: 'S', SH: 'S', A: 'A', B: 'B', C: 'C', D: 'D' };

function useWidth(ref, fallback = 600) {
  const [w, setW] = useState(fallback);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

function Scatter({ plays }) {
  const box = useRef(null);
  const W = useWidth(box);
  const H = 300, L = 48, R = 12, T = 22, B = 34;
  const [hover, setHover] = useState(null);
  const pts = plays.filter((p) => p.stars != null && p.accuracy != null);
  const sMin = Math.floor(Math.min(...pts.map((p) => p.stars)) * 2) / 2;
  const sMax = Math.ceil(Math.max(...pts.map((p) => p.stars)) * 2) / 2;
  const aMin = Math.max(80, Math.floor(Math.min(...pts.map((p) => p.accuracy))) - 0.5);
  const ppMax = Math.max(...pts.map((p) => p.pp ?? 0));
  const X = (s) => L + ((s - sMin) / (sMax - sMin || 1)) * (W - L - R);
  const TOP = 100.4;
  const Y = (a) => T + ((TOP - a) / (TOP - aMin || 1)) * (H - T - B);
  const r = (pp) => 3 + 7 * Math.sqrt(Math.max(0, pp ?? 0) / (ppMax || 1));
  const bands = TIERS.filter((t) => t.max > sMin && t.min < sMax);
  const accTicks = [100, ...[1, 2, 3, 4].map((k) => 100 - ((100 - aMin) * k) / 4)].map((v) => Math.round(v * 10) / 10);
  const starTicks = []; for (let s = sMin; s <= sMax + 1e-9; s += 0.5) starTicks.push(Math.round(s * 10) / 10);

  return (
    <div className="scatter-frame" ref={box} onPointerLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Top plays by star rating and accuracy">
        {bands.map((t) => {
          const x1 = X(Math.max(t.min, sMin)), x2 = X(Math.min(t.max, sMax));
          return (
            <g key={t.id}>
              <rect x={x1} y={T} width={Math.max(0, x2 - x1)} height={H - T - B} fill={t.color} opacity="0.09" />
              <text x={(x1 + x2) / 2} y={T - 7} textAnchor="middle" fontSize="10.5" fill={t.color} fontFamily="Cinzel, serif" fontWeight="700">
                {x2 - x1 > 70 ? t.rank : threatStars(t.threat)}
              </text>
            </g>
          );
        })}
        {accTicks.map((a) => (
          <g key={a}>
            <line x1={L} x2={W - R} y1={Y(a)} y2={Y(a)} stroke="#5a32142e" strokeDasharray="3 4" />
            <text x={L - 6} y={Y(a) + 4} textAnchor="end" fontSize="11" fill="#5a4332">{a}%</text>
          </g>
        ))}
        {starTicks.map((s) => <text key={s} x={X(s)} y={H - 12} textAnchor="middle" fontSize="11" fill="#5a4332">{s}★</text>)}
        {[...pts].sort((a, b) => (a.pp ?? 0) - (b.pp ?? 0)).map((p, i) => (
          <circle key={i} cx={X(p.stars)} cy={Y(p.accuracy)} r={r(p.pp)}
            fill={GRADE_COLOR[p.scoreRank] ?? '#6d5a48'} fillOpacity={hover === p ? 1 : 0.72}
            stroke={hover === p ? '#2c2118' : '#fff8ea'} strokeWidth={hover === p ? 2 : 1}
            onPointerEnter={() => setHover(p)} onClick={() => setHover(p)} style={{ cursor: 'pointer' }} />
        ))}
      </svg>
      {hover && (
        <div className="tooltip" style={{ left: `${Math.min(Math.max(X(hover.stars), 110), W - 110)}px`, top: `${Y(hover.accuracy) - r(hover.pp)}px` }}>
          <p>{hover.map.split(' — ').pop()} [{hover.difficulty}]</p>
          <strong>{hover.stars.toFixed(2)}★ · {GRADE_NAME[hover.scoreRank] ?? hover.scoreRank} · {fmtAcc(hover.accuracy)} · {fmtPp(hover.pp)}pp</strong>
        </div>
      )}
      <ul className="scatter-key" aria-label="Legend">
        <li><span style={{ background: GRADE_COLOR.X }} />SS</li>
        <li><span style={{ background: GRADE_COLOR.S }} />S</li>
        <li><span style={{ background: GRADE_COLOR.A }} />A</li>
        <li><span style={{ background: GRADE_COLOR.B }} />B or lower</li>
        <li className="key-note">Bigger dot = more pp</li>
      </ul>
    </div>
  );
}

function Histogram({ plays }) {
  const buckets = starBuckets(plays);
  const max = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <div className="histo" role="img" aria-label="How many top plays sit in each quarter-star band">
      {buckets.map((b) => {
        const t = tierFor(b.from);
        return (
          <div className="histo-col" key={b.from} title={`${b.from.toFixed(2)}–${b.to.toFixed(2)}★: ${b.count}`}>
            <span className="histo-n">{b.count || ''}</span>
            <span className="histo-bar" style={{ height: `${(b.count / max) * 100}%`, background: t.color }} />
            <span className="histo-label">{b.from % 0.5 === 0 ? b.from.toFixed(1) : ''}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function Grounds({ j, ctx }) {
  const g = useMemo(() => huntingGrounds(j.plays), [j.plays]);
  if (!g.total) return null;
  const shown = g.tiers.filter((t) => t.count > 0 || t.threat === (g.next?.threat ?? 0));

  return (
    <section className="section" id="grounds" aria-labelledby="grounds-title">
      <SectionHead id="grounds" kicker="Bestiary" title="Hunting grounds" intro={`Your best ${g.total} catches sorted by threat level. Star rating is the monster's danger; accuracy is how clean the kill was.`} ctx={ctx} page="grounds" />

      <div className="grounds-highlights">
        {g.comfort && (
          <article className="note"><Pin i={2} /><h3 className="stat-label">Home turf</h3>
            <p className="stat-value long">{g.comfort.rank}</p>
            <p className="stat-hint">{g.comfort.count} of {g.total} kills · {g.comfort.min}–{g.comfort.max}★</p></article>
        )}
        {g.topStar && (
          <article className="note"><Pin i={6} /><h3 className="stat-label">Frontier kill</h3>
            <p className="stat-value">{g.topStar.stars.toFixed(2)}★</p>
            <p className="stat-hint">{g.topStar.map.split(' — ').pop()} · {GRADE_NAME[g.topStar.scoreRank]} · {fmtAcc(g.topStar.accuracy)}</p></article>
        )}
        {g.topSS && (
          <article className="note"><Pin i={1} /><h3 className="stat-label">Hardest SS</h3>
            <p className="stat-value">{g.topSS.stars.toFixed(2)}★</p>
            <p className="stat-hint">{g.topSS.map.split(' — ').pop()} [{g.topSS.difficulty}]</p></article>
        )}
        {g.avgStars != null && (
          <article className="note"><Pin i={4} /><h3 className="stat-label">Average threat</h3>
            <p className="stat-value">{g.avgStars.toFixed(2)}★</p>
            <p className="stat-hint">across the top {g.total}{g.sharpest ? ` · cleanest in ${g.sharpest.rank} (${fmtAcc(g.sharpest.avgAcc)})` : ''}</p></article>
        )}
      </div>

      <article className="chart-card grounds-chart">
        <div className="chart-top"><h3>The spread</h3><p className="chart-now">Tap a dot for the hunt</p></div>
        <Scatter plays={j.plays} />
      </article>

      <article className="chart-card grounds-chart">
        <div className="chart-top"><h3>Kills by quarter-star</h3><p className="chart-now">{g.active.length} threat tiers hunted</p></div>
        <Histogram plays={j.plays} />
      </article>

      <ol className="tier-list">
        {shown.map((t) => (
          <li key={t.id} className={`note tier-card${t.count === 0 ? ' tier-unknown' : ''}`} style={{ '--tier': t.color }}>
            <div className="tier-head">
              <span className="tier-stars" aria-label={`Threat ${t.threat}`}>{threatStars(t.threat)}</span>
              <div>
                <h3>{t.rank} <span className="tier-beast">· {t.beast}</span></h3>
                <p className="quest-date">{t.min}{Number.isFinite(t.max) ? `–${t.max}` : '+'}★</p>
              </div>
              <p className="tier-count">{t.count || '?'}</p>
            </div>
            {t.count > 0 ? (
              <>
                <p className="tier-blurb">{t.blurb}</p>
                <dl className="bounty-stats tier-stats">
                  <div><dt>Avg acc</dt><dd>{fmtAcc(t.avgAcc)}</dd></div>
                  <div><dt>S or better</dt><dd>{t.s}/{t.count}</dd></div>
                  <div><dt>SS</dt><dd>{t.ss}</dd></div>
                  <div><dt>Best carve</dt><dd>{fmtPp(t.best?.pp)}pp</dd></div>
                </dl>
                {t.best && <p className="bounty-notes">Prize: {t.best.map.split(' — ').pop()} [{t.best.difficulty}] · {fmtDate(t.best.date)}</p>}
              </>
            ) : (
              <p className="tier-blurb">No kills logged in the top {g.total} yet. {t.blurb}</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
