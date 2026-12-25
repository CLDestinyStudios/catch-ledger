import { useEffect, useRef, useState } from 'react';

const DAY = 864e5;
const tick = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// Round numbers inside [lo, hi].
export function niceTicks(lo, hi, want = 3) {
  const raw = (hi - lo) / want, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw * 0.999);
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

export function useWidth(fallback = 600) {
  const ref = useRef(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

// Hand-rolled line chart on a real time axis.
export default function Chart({ title, points, format, tickFormat = format, invert = false, goal, note, tall = false }) {
  const [box, W] = useWidth();
  const [hover, setHover] = useState(null);
  const H = tall ? 320 : 210, L = 62, R = 18, T = 18, B = 30;
  const last = points.at(-1);
  if (points.length < 2) return null;

  const vals = points.map((p) => p.v);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const showGoal = goal != null && goal > lo * 0.6 && goal < hi * 1.6;
  if (showGoal) { lo = Math.min(lo, goal); hi = Math.max(hi, goal); }
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.1; lo -= pad; hi += pad;
  const t0 = points[0].t, t1 = Math.max(last.t, t0 + DAY);
  const X = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
  const Y = (v) => { const k = (v - lo) / (hi - lo); return invert ? T + k * (H - T - B) : H - B - k * (H - T - B); };
  const ticks = niceTicks(lo, hi, tall ? 4 : 3);
  const n = Math.max(2, Math.min(5, Math.floor(W / 130)));
  const xt = Array.from({ length: n }, (_, i) => t0 + ((t1 - t0) * i) / (n - 1));
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('');

  const move = (ev) => {
    const r = box.current.getBoundingClientRect();
    const x = ev.clientX - r.left;
    setHover(points.reduce((a, p) => (Math.abs(X(p.t) - x) < Math.abs(X(a.t) - x) ? p : a), points[0]));
  };
  const at = hover ?? last;

  return (
    <figure className="chart">
      <figcaption><h4>{title}</h4><p><strong>{format(at.v)}</strong> <span>{at.label}</span></p></figcaption>
      <div className="plot" ref={box} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)}>
        <svg width={W} height={H} role="img" aria-label={`${title}, from ${format(points[0].v)} to ${format(last.v)}`}>
          {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} className="grid" /><text x={L - 8} y={Y(v) + 4} textAnchor="end">{tickFormat(v)}</text></g>)}
          {xt.map((t, i) => <text key={t} x={X(t)} y={H - 8} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>{tick(t)}</text>)}
          {showGoal && <g className="goal"><line x1={L} x2={W - R} y1={Y(goal)} y2={Y(goal)} /><text x={W - R} y={Y(goal) - 7} textAnchor="end">5-digit line</text></g>}
          <path d={path} className="trace" />
          {hover && <line x1={X(at.t)} x2={X(at.t)} y1={T} y2={H - B} className="grid" />}
          <rect x={X(at.t) - 6} y={Y(at.v) - 6} width="12" height="12" transform={`rotate(45 ${X(at.t)} ${Y(at.v)})`} className="mark" />
        </svg>
      </div>
      {note && <p className="fine">{note}</p>}
    </figure>
  );
}
