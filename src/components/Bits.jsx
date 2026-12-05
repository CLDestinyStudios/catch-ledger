import { useId, useMemo, useState } from 'react';
import { misoLines } from '../lib/miso.js';

const PIN_COLORS = ['#ff66aa', '#e07a3d', '#d4a017', '#7a4ea3', '#2f7a68', '#c46b4a', '#c73b78', '#8a6232'];
export const Pin = ({ i = 0 }) => <span className="pin" aria-hidden="true" style={{ background: PIN_COLORS[i % PIN_COLORS.length] }} />;

export const Ears = () => (
  <svg className="ears" viewBox="0 0 88 72" aria-hidden="true">
    <path d="M14 66 L30 8 L46 52 Z" fill="#e38a45" /><path d="M22 58 L31 20 L40 48 Z" fill="#ffd8c2" />
    <path d="M74 66 L58 8 L42 52 Z" fill="#e38a45" /><path d="M66 58 L57 20 L48 48 Z" fill="#ffd8c2" />
  </svg>
);

export const Paw = ({ className }) => (
  <svg className={className} viewBox="-40 -40 80 80" aria-hidden="true" fill="currentColor">
    <ellipse cx="0" cy="16" rx="22" ry="16" /><ellipse cx="-28" cy="-8" rx="9" ry="12" />
    <ellipse cx="-10" cy="-22" rx="9" ry="12" /><ellipse cx="10" cy="-22" rx="9" ry="12" /><ellipse cx="28" cy="-8" rx="9" ry="12" />
  </svg>
);

export function Seal({ letter }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="seal-svg" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ffb3d4" /><stop offset="42%" stopColor="#ff66aa" /><stop offset="100%" stopColor="#9c2458" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill={`url(#${id})`} />
      <circle cx="60" cy="60" r="46" fill="none" stroke="#ffe4f0" strokeWidth="1.5" strokeDasharray="2 3" />
      <g transform="translate(60 58) scale(0.42)" opacity="0.35" fill="#fff7fb">
        <ellipse cx="0" cy="16" rx="22" ry="16" /><ellipse cx="-28" cy="-8" rx="9" ry="12" />
        <ellipse cx="-10" cy="-22" rx="9" ry="12" /><ellipse cx="10" cy="-22" rx="9" ry="12" /><ellipse cx="28" cy="-8" rx="9" ry="12" />
      </g>
      <text x="60" y="74" textAnchor="middle" fontFamily="Cinzel, Palatino, serif" fontSize={letter.length > 1 ? 30 : 36} fill="#fffafb" fontWeight="700">{letter}</text>
    </svg>
  );
}

export function Meter({ pct, label, className = '' }) {
  const v = Math.round(Math.max(0, Math.min(100, pct ?? 0)));
  return (
    <div className={`goal-track ${className}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-label={label}>
      <span className="goal-fill" style={{ width: `${v}%` }} />
    </div>
  );
}

// Miso: tap her for another line.
function useMiso(ctx, page) {
  const lines = useMemo(() => misoLines(ctx, page), [ctx, page]);
  const [i, setI] = useState(() => Math.floor(Math.random() * lines.length));
  const [k, setK] = useState(0);
  const next = () => {
    if (lines.length < 2) { setK((n) => n + 1); return; }
    let n = i; while (n === i) n = Math.floor(Math.random() * lines.length);
    setI(n); setK((v) => v + 1);
  };
  return { line: lines[i % lines.length], next, k };
}

export function MisoBig({ ctx }) {
  const { line, next, k } = useMiso(ctx, 'board');
  return (
    <div className="companion companion-board">
      <p className="speech speech-pop" key={k} aria-live="polite"><span className="speech-name">Miso</span>{line}</p>
      <button className="miso-hit" onClick={next} aria-label="Ask Miso for another line">
        <img className="miso" src="/img/miso.webp" alt="" width="216" height="270" />
      </button>
    </div>
  );
}

export function MisoPeek({ ctx, page }) {
  const { line, next, k } = useMiso(ctx, page);
  return (
    <div className="companion-peek">
      <p className="speech speech-pop" key={k} aria-live="polite"><span className="speech-name">Miso</span>{line}</p>
      <button className="miso-hit" onClick={next} aria-label="Ask Miso for another line">
        <img className="miso-peek" src="/img/miso.webp" alt="" width="50" height="62" />
      </button>
    </div>
  );
}

export function SectionHead({ id, kicker, title, intro, ctx, page }) {
  const head = (
    <div className="section-head">
      <p className="kicker">{kicker}</p>
      <h2 id={`${id}-title`}>{title}</h2>
      {intro && <p className="intro">{intro}</p>}
    </div>
  );
  if (!page) return head;
  return <div className="with-mascot">{head}<MisoPeek ctx={ctx} page={page} /></div>;
}
