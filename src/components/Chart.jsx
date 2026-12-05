import { useEffect, useRef, useState } from 'react';
import { chartLabel, entryLabel } from '../lib/journal.js';

// Hand-rolled SVG line chart. Gaps in the data break the line on purpose:
// a gap means "not written down", not zero.
export default function Chart({ title, snapshots, field, format, tickFormat, invert = false, note }) {
  const pts = snapshots.map((s, i) => ({ i, s, v: typeof s[field] === 'number' ? s[field] : null }));
  const vals = pts.filter((p) => p.v != null).map((p) => p.v);
  const latest = [...pts].reverse().find((p) => p.v != null);
  const [hover, setHover] = useState(null);
  const box = useRef(null);
  const [W, setW] = useState(600);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const H = 260, L = 64, R = 14, T = 14, B = 34;
  const n = Math.max(pts.length - 1, 1);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const X = (i) => L + (i / n) * (W - L - R);
  const Y = (v) => { const t = (v - lo) / (hi - lo); return invert ? T + t * (H - T - B) : H - B - t * (H - T - B); };

  const segs = []; let cur = [];
  for (const p of pts) { if (p.v == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push(p); }
  if (cur.length) segs.push(cur);
  const ticks = [0, 1, 2, 3].map((k) => lo + ((hi - lo) * k) / 3);
  const every = Math.ceil(pts.length / Math.max(3, Math.floor(W / 90)));

  const onMove = (ev) => {
    const r = box.current.getBoundingClientRect();
    const sx = ((ev.clientX - r.left) / r.width) * W;
    const i = Math.round(((sx - L) / (W - L - R)) * n);
    const p = pts[Math.max(0, Math.min(pts.length - 1, i))];
    setHover(p && p.v != null ? p : null);
  };

  return (
    <article className="chart-card">
      <div className="chart-top"><h3>{title}</h3><p className="chart-now">Latest {latest ? format(latest.v) : '–'}</p></div>
      {vals.length < 2 ? <p className="chart-empty">Not enough saved lines to draw this yet.</p> : (
        <div className="chart-frame" ref={box} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title} by snapshot`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={L} x2={W - R} y1={Y(t)} y2={Y(t)} stroke="#5a32142e" strokeDasharray="3 4" />
                <text x={L - 8} y={Y(t) + 4} textAnchor="end" fontSize="12" fill="#5a4332">{(tickFormat ?? format)(t)}</text>
              </g>
            ))}
            {pts.map((p) => (p.i % every === 0 || p.i === pts.length - 1) && (
              <text key={p.i} x={X(p.i)} y={H - 10} textAnchor="middle" fontSize="11" fill="#5a4332">{chartLabel(p.s)}</text>
            ))}
            {segs.map((sg, k) => (
              <polyline key={k} fill="none" stroke="#ff66aa" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"
                points={sg.map((p) => `${X(p.i)},${Y(p.v)}`).join(' ')} vectorEffect="non-scaling-stroke" />
            ))}
            {pts.filter((p) => p.v != null).map((p) => (
              <circle key={p.i} cx={X(p.i)} cy={Y(p.v)} r={hover?.i === p.i ? 6 : 4} fill="#fff8ea" stroke="#9d245c" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {hover && (
            <div className="tooltip" style={{ left: `${Math.min(Math.max(X(hover.i), 70), W - 70)}px`, top: `${Y(hover.v)}px` }}>
              <p>{entryLabel(hover.s)}</p><strong>{format(hover.v)}</strong>
            </div>
          )}
        </div>
      )}
      {note && <p className="chart-note">{note}</p>}
      <details className="chart-table">
        <summary>Every saved line</summary>
        <table><thead><tr><th>Date</th><th>{title}</th></tr></thead>
          <tbody>{pts.map((p) => <tr key={p.i}><td>{entryLabel(p.s)}</td><td>{p.v == null ? 'Not recorded' : format(p.v)}</td></tr>)}</tbody>
        </table>
      </details>
    </article>
  );
}
