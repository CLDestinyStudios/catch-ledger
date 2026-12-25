import { useState } from 'react';
import { fmtAcc, fmtPp, songOf } from '../lib/journal.js';
import { isS, isSS } from '../lib/modes.js';
import { useWidth } from './Chart.jsx';
import Miso from './Miso.jsx';

const grade = (p) => (isSS(p) ? 'SS' : p.scoreRank.replace('H', ''));
const tone = (p) => (isSS(p) ? 'g-ss' : isS(p) ? 'g-s' : p.scoreRank === 'A' ? 'g-a' : 'g-b');

function Spread({ plays }) {
  const [box, W] = useWidth();
  const [hover, setHover] = useState(null);
  const pts = plays.filter((p) => p.stars != null && p.accuracy != null);
  const H = 320, L = 46, R = 14, T = 16, B = 30;
  const xs = pts.map((p) => p.stars), ys = pts.map((p) => p.accuracy);
  const x0 = Math.floor(Math.min(...xs) * 2) / 2, x1 = Math.max(x0 + 0.5, Math.ceil(Math.max(...xs) * 2) / 2);
  const y0 = Math.floor(Math.min(...ys)) - 0.5, y1 = 100.4;
  const big = Math.max(...pts.map((p) => p.pp ?? 0), 1);
  const X = (s) => L + ((s - x0) / (x1 - x0)) * (W - L - R);
  const Y = (a) => T + ((y1 - a) / (y1 - y0)) * (H - T - B);
  const r = (p) => 4 + 8 * Math.sqrt(Math.max(0, p.pp ?? 0) / big);
  const step = x1 - x0 > 4 ? 1 : 0.5;
  const xt = []; for (let s = x0; s <= x1 + 1e-9; s += step) xt.push(s);
  const yt = [0, 1, 2, 3].map((k) => 100 - ((100 - y0) * k) / 3);
  const at = hover ?? [...pts].sort((a, b) => (b.pp ?? 0) - (a.pp ?? 0))[0];
  return (
    <figure className="chart">
      <figcaption>
        <h4>Accuracy against stars</h4>
        <p><strong>{songOf(at)}</strong> <span>{at.stars.toFixed(2)}★, {grade(at)}, {fmtAcc(at.accuracy)}, {fmtPp(at.pp)}pp</span></p>
      </figcaption>
      <div className="plot" ref={box} onPointerLeave={() => setHover(null)}>
        <svg width={W} height={H} role="img" aria-label="Best plays by star rating and accuracy">
          {yt.map((a) => <g key={a}><line x1={L} x2={W - R} y1={Y(a)} y2={Y(a)} className="grid" /><text x={L - 8} y={Y(a) + 4} textAnchor="end">{Math.round(a)}%</text></g>)}
          {xt.map((s) => <text key={s} x={X(s)} y={H - 8} textAnchor="middle">{s}★</text>)}
          {[...pts].sort((a, b) => (b.pp ?? 0) - (a.pp ?? 0)).map((p, i) => (
            <circle key={i} cx={X(p.stars)} cy={Y(p.accuracy)} r={r(p)} className={`${tone(p)}${at === p ? ' on' : ''}`} onPointerEnter={() => setHover(p)} onClick={() => setHover(p)} />
          ))}
        </svg>
      </div>
      <ul className="key"><li className="g-ss">SS</li><li className="g-s">S</li><li className="g-a">A</li><li className="g-b">B or lower</li><li className="plain">Bigger means more pp</li></ul>
    </figure>
  );
}

export default function Stars({ m, j }) {
  const r = m.stars;
  if (!r.total) return null;
  const max = Math.max(...r.bands.map((b) => b.count));
  const shown = r.bands.filter((b) => b.count || b === r.next);
  return (
    <section id="stars" aria-labelledby="stars-t">
      <div className="head"><div><h3 id="stars-t">By star rating</h3><p>Your best {r.total} plays in {m.name}. Ratings include mods like Double Time.</p></div><Miso page="stars" m={m} j={j} /></div>
      <div className="cutbox two">
        <Spread plays={m.plays} />
        <ol className="bands">
          {shown.map((b) => (
            <li key={b.name} className={b.count ? '' : 'none'}>
              <p><b>{b.name}</b> <span>{b.max === Infinity ? `${b.min}★ and up` : `${b.min} to ${b.max}★`}</span></p>
              <span className="bar"><i style={{ width: `${(b.count / max) * 100}%` }} /></span>
              <p className="count">{b.count || 'None yet'}{b.count ? <span> at {fmtAcc(b.acc)}{b.s ? `, ${b.s} S or better` : ''}</span> : null}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
