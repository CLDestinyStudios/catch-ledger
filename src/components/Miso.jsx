import { useMemo, useState } from 'react';
import { misoLines } from '../lib/miso.js';
import { Cape } from './Art.jsx';

export default function Miso({ page, m, j, big = false }) {
  const lines = useMemo(() => misoLines(page, m, j), [page, m, j]);
  const [turn, setTurn] = useState(() => Math.floor(Math.random() * 997));
  const next = () => setTurn((t) => t + 1 + (lines.length > 2 ? Math.floor(Math.random() * (lines.length - 1)) : 0));
  return (
    <div className={big ? 'miso big' : 'miso'}>
      <p className="says" key={turn} aria-live="polite">{lines[turn % lines.length]}</p>
      <button type="button" onClick={next} aria-label="Ask Miso for another line">
        {big && <Cape />}
        <img src="/img/miso-rose.webp" alt="Miso the cat, waving, in black and red" width="720" height="900" />
      </button>
    </div>
  );
}
