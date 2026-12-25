import { fmtAcc, fmtDate, fmtDuration, fmtInt, fmtPp, fmtShort, entryLabel } from '../lib/journal.js';
import { Rank } from './Hero.jsx';
import Miso from './Miso.jsx';
import Chart from './Chart.jsx';

function Up({ v, text }) {
  if (v == null || Math.abs(v) < 0.005) return null;
  return <span className={v > 0 ? 'up' : 'down'}>{v > 0 ? '+' : '−'}{text(Math.abs(v))}</span>;
}

function story(m) {
  const c = m.climb;
  if (c.rank == null) return ['No rank here yet.', 'Set a few ranked scores and the climb starts.'];
  if (c.inside) {
    const lasts = m.slip && m.id !== 'fruits' ? Math.floor(c.cushion / m.slip) : null;
    return [
      c.rank < 10000 ? 'Past the goal, at four digits.' : `In, with ${fmtInt(c.cushion)} places to spare.`,
      lasts ? `It slips about ${fmtInt(m.slip)} places a day while you're not playing it, so the cushion lasts roughly ${fmtInt(lasts)} days untouched.` : `That's ${fmtInt(c.cushion)} places better than the 5-digit line needs.`,
    ];
  }
  return [
    `${fmtInt(c.left)} places to cut.`,
    m.slip ? `It slips about ${fmtInt(m.slip)} places on a day you don't play it.` : `Started at ${fmtInt(c.start)}.`,
  ];
}

export function Climb({ m, set }) {
  const c = m.climb;
  if (c.heldFromStart || !c.segs.length) return null;
  return (
    <div className="climb">
      <h4>The climb from {fmtInt(c.start)}</h4>
      <ol>
        {c.segs.map((s) => (
          <li key={s.to} className={s.fill >= 1 ? 'done' : s === c.next ? 'now' : ''}>
            <span className="blade"><i style={{ width: `${s.fill * 100}%` }} /></span>
            <b>{s.to === c.target ? '99,999' : fmtInt(s.to)}</b>
          </li>
        ))}
      </ol>
      <p className="fine">{c.closed > 0 ? `${fmtInt(c.closed)} places closed since ${fmtShort(set)}.` : c.closed < 0 ? `${fmtInt(-c.closed)} places behind the start line right now.` : `Start line drawn ${fmtShort(set)}.`}</p>
    </div>
  );
}

export default function Stand({ m, j }) {
  const l = m.latest ?? {};
  const [lead, rest] = story(m);
  const d = m.delta;
  const g = l.grades;
  const rows = [
    ['Performance', `${fmtPp(l.pp)}pp`, <Up v={d.pp} text={(v) => fmtPp(Math.round(v * 100) / 100)} />],
    ['Accuracy', fmtAcc(l.accuracy), <Up v={d.accuracy} text={(v) => `${v.toFixed(2)}%`} />],
    [`${m.country} rank`, `#${fmtInt(l.countryRank)}`, <Up v={d.countryRank} text={fmtInt} />],
    ['Plays', fmtInt(l.playCount), <Up v={d.playCount} text={fmtInt} />],
    ['Play time', fmtDuration(l.playTimeSeconds), null],
    ['Level', fmtInt(l.level), l.levelProgress != null ? <span className="dim">{l.levelProgress}% to {l.level + 1}</span> : null],
    [m.hits, fmtInt(l.totalHits), null],
    ['Longest combo', l.maxCombo != null ? `${fmtInt(l.maxCombo)}x` : '–', null],
    ['Best rank ever', m.peak ? `#${fmtInt(m.peak.rank)}` : '–', m.peak?.date ? <span className="dim">{fmtDate(m.peak.date)}</span> : null],
    ['SS, S and A ranks', g ? `${(g.ss ?? 0) + (g.ssh ?? 0)}, ${(g.s ?? 0) + (g.sh ?? 0)}, ${g.a ?? 0}` : '–', null],
  ];
  return (
    <section id="stand" className="stand" aria-labelledby="stand-t">
      <div className="stand-top">
        <div>
          <h2 id="stand-t">{m.name}</h2>
          <p className="huge"><Rank value={m.climb.rank} target={m.climb.target} /></p>
          <p className="lead"><strong>{lead}</strong> {rest}</p>
          <Climb m={m} set={j.campaign.set} />
        </div>
        <Miso page="stand" m={m} j={j} big />
      </div>
      <dl className="sheet cutbox">
        {rows.map(([k, v, extra]) => <div key={k}><dt>{k}</dt><dd>{v} {extra}</dd></div>)}
      </dl>
      <p className="fine on-ground">{m.latest ? `From the ${entryLabel(m.latest)} sync.` : ''} Changes are since the sync before it.</p>
    </section>
  );
}

const brief = (pts) => pts.map((p) => ({ ...p, label: p.label.replace(/, \d{4}/, '').replace(/^(\w{3})\w*/, '$1') }));

export function Lines({ m }) {
  const { rank, pp, accuracy, playCount } = m.lines;
  const small = [
    <Chart key="pp" title="Performance" points={brief(pp)} format={(v) => `${fmtPp(Math.round(v * 100) / 100)}pp`} tickFormat={fmtInt} />,
    <Chart key="acc" title="Accuracy" points={brief(accuracy)} format={fmtAcc} tickFormat={(v) => `${v.toFixed(1)}%`} />,
    <Chart key="plays" title="Plays" points={brief(playCount)} format={fmtInt} />,
  ];
  const ready = pp.length >= 4;
  const jump = m.jump && m.jump.gain >= 100 ? `Biggest single day: ${fmtInt(m.jump.gain)} places gained on ${fmtShort(m.jump.date)}.` : null;
  return (
    <section id="line" aria-labelledby="line-t">
      <h3 id="line-t">The line so far</h3>
      <div className="cutbox charts">
        <Chart title="Global rank" points={rank} format={(v) => `#${fmtInt(v)}`} tickFormat={fmtInt} invert goal={99999} tall note={['Up is better.', jump].filter(Boolean).join(' ')} />
        {ready ? <div className="trio">{small}</div> : <p className="fine">Performance, accuracy and plays start drawing here after a few more syncs.</p>}
      </div>
    </section>
  );
}
