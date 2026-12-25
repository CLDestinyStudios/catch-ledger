import { fmtInt, fmtPp } from '../lib/journal.js';
import Art from './Art.jsx';

// The digit that has to go gets slashed.
export function Rank({ value, target }) {
  if (value == null) return <span className="rank">No rank</span>;
  const text = fmtInt(value);
  if (value <= target) return <span className="rank">{text}</span>;
  const cut = String(value).length - String(target).length;
  return <span className="rank"><span className="cut">{text.slice(0, cut)}</span>{text.slice(cut)}</span>;
}

export const verdict = (c) => (c.rank == null ? 'Not ranked yet' : c.inside ? (c.rank < 10000 ? 'In, at four digits' : `In, ${fmtInt(c.cushion)} to spare`) : `${fmtInt(c.left)} to cut`);

export default function Hero({ j, active, onPick }) {
  const names = j.outside.map((m) => m.name);
  return (
    <section className="hero" aria-labelledby="goal">
      <div className="hero-copy">
        <h2 id="goal">5 digits in every mode</h2>
        <p><strong>{j.inside} of 4 are in.</strong> {j.left > 0 ? `${fmtInt(j.left)} places left to cut in ${names.join(' and ')}.` : 'All four, at the same time. Done.'}</p>
      </div>
      <div className="four">
        {j.modes.map((m) => (
          <button type="button" key={m.id} className={`panel ${m.id}`} aria-pressed={active === m.id} onClick={() => onPick(m.id)}>
            <Art mode={m.id} />
            <span className="panel-in">
              <span className="panel-name">{m.name}</span>
              <Rank value={m.climb.rank} target={m.climb.target} />
              <span className="panel-note">{verdict(m.climb)}</span>
              <span className="panel-pp">{fmtPp(m.latest?.pp)}pp</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
