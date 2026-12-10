import { useEffect, useRef, useState } from 'react';
import {
  fmtInt, fmtPp, fmtAcc, fmtPct, fmtDuration, fmtDate, fmtShort, entryLabel, rankSeal,
} from '../lib/journal.js';
import Chart from './Chart.jsx';
import { Pin, Seal, Meter, MisoBig, SectionHead, Paw } from './Bits.jsx';
import { tierFor, threatStars } from '../lib/threat.js';

const plural = (n, w) => `${fmtInt(Math.abs(n))} ${w}${Math.abs(n) === 1 ? '' : 's'}`;

function Delta({ value, kind }) {
  if (value == null) return null;
  const good = value > 0, zero = Math.abs(value) < 1e-9;
  const cls = zero ? 'neutral' : good ? 'good' : 'bad';
  const text = {
    rank: () => (zero ? 'No change' : `${plural(value, 'place')} ${good ? 'higher' : 'lower'}`),
    pp: () => `${good ? '+' : '−'}${fmtPp(Math.abs(value))} pp`,
    acc: () => `${good ? '+' : '−'}${Math.abs(value).toFixed(2)}%`,
    plays: () => `+${plural(value, 'play')}`,
    time: () => `+${fmtDuration(value)}`,
    level: () => `+${value.toFixed(2)} levels`,
    score: () => `${good ? '+' : '−'}${fmtInt(Math.abs(value))}`,
  }[kind]();
  return <p className={`delta ${kind === 'plays' || kind === 'time' || kind === 'score' ? (zero ? 'neutral' : 'good') : cls}`}>{text}</p>;
}

function Stat({ i, label, value, long, hint, children, testid }) {
  return (
    <article className="note stat-card" data-testid={testid}>
      <Pin i={i} /><h3 className="stat-label">{label}</h3>
      <p className={`stat-value${long ? ' long' : ''}`}>{value}</p>
      {hint && <p className="stat-hint">{hint}</p>}
      {children}
    </article>
  );
}

export function Board({ j, ctx }) {
  const l = j.latest;
  if (!l) return <section className="section" id="board"><div className="empty"><p>The board is clear. Pin a snapshot and Miso will cheer.</p></div></section>;
  const seal = rankSeal(l.globalRank);
  const sameDay = j.prev && j.prev.date === l.date;
  const d = j.deltas;
  const climbFirst = j.first?.globalRank != null && l.globalRank != null ? j.first.globalRank - l.globalRank : null;
  const startSnap = j.journalStart ? j.snapshots.find((s) => s.date === j.journalStart) : null;
  const climbStart = startSnap?.globalRank != null && l.globalRank != null ? startSnap.globalRank - l.globalRank : null;
  const g = j.goal;
  const gr = l.grades;

  return (
    <section className="section" id="board" aria-labelledby="board-title">
      <div className="section-head"><p className="kicker">Hunter card</p><h2 id="board-title">The board</h2><p className="intro">Latest guild report, set against the one before it.</p></div>
      <div className="hero-grid">
        <article className="note seal-card">
          <Seal letter={seal.letter} />
          <div>
            <p className="seal-name">{seal.letter} · {seal.name}</p>
            <p className="as-of">{entryLabel(l)}</p>
            {j.prev && <p className="compare">Compared with {sameDay ? 'the earlier entry the same day' : `the ${fmtShort(j.prev.date)} entry`}, global rank {fmtInt(j.prev.globalRank)}.</p>}
            <ul className="climb-lines">
              {climbFirst > 0 && <li>Climbed {fmtInt(climbFirst)} since {fmtShort(j.first.date)}.</li>}
              {climbStart > 0 && <li>{fmtInt(climbStart)} since the {fmtShort(j.journalStart)} journal start.</li>}
            </ul>
            <p className="snapshot-count">{j.snapshots.length} guild reports filed</p>
            <details className="rank-key"><summary>Guild marks</summary><p>Seals on this board only. SS Mythic is top 10, S Champion top 100, A Adept top 1,000, B Hunter top 10,000, C Scout top 50,000, D Recruit beyond.</p></details>
          </div>
        </article>
        <MisoBig ctx={ctx} />
        {g && (
          <article className="note goal-card">
            <Pin i={0} />
            <p className="open-ribbon">{g.reached ? 'Quest clear' : 'Urgent quest'}</p>
            <h3>{g.title}</h3>
            <p className="goal-percent">{g.reached ? 'Reached' : g.pct == null ? '–' : fmtPct(g.pct)}</p>
            <Meter pct={g.bar} label={`${g.title}. ${g.pct == null ? 'Not recorded' : fmtPct(g.pct)}.`} />
            <div className="goal-scale"><span>Start {fmtInt(g.startGlobalRank)}</span><span>Now {fmtInt(g.rank)}</span><span>Goal {fmtInt(g.targetGlobalRank)}</span></div>
            {g.closed != null && <p>{g.closed >= 0 ? `${fmtInt(g.closed)} places closed from ${fmtInt(g.startGlobalRank)}.` : `${fmtInt(-g.closed)} places behind the starting line.`}</p>}
            {g.remaining > 0 && <p>{fmtInt(g.remaining)} places left on the hunt.</p>}
          </article>
        )}
      </div>

      <div className="stat-grid">
        <Stat i={0} label="Global rank" value={fmtInt(l.globalRank)} testid="stat-global"><Delta value={d.globalRank} kind="rank" /></Stat>
        <Stat i={1} label={`${j.country} rank`} value={fmtInt(l.countryRank)}><Delta value={d.countryRank} kind="rank" /></Stat>
        <Stat i={2} label="Performance" value={fmtPp(l.pp)}><Delta value={d.pp} kind="pp" /></Stat>
        <Stat i={3} label="Accuracy" value={fmtAcc(l.accuracy)}><Delta value={d.accuracy} kind="acc" /></Stat>
        <Stat i={4} label="Play count" value={fmtInt(l.playCount)}><Delta value={d.playCount} kind="plays" /></Stat>
        <Stat i={5} label="Play time" value={fmtDuration(l.playTimeSeconds)}><Delta value={d.playTimeSeconds} kind="time" /></Stat>
        <Stat i={6} label="Hunter rank" value={l.level != null ? `HR ${l.level}` : '–'} hint={l.levelProgress != null ? `${l.levelProgress}% to HR ${l.level + 1}` : null}>
          {l.levelProgress != null && <div className="level-bar"><span style={{ width: `${l.levelProgress}%` }} /></div>}
          <Delta value={d.level} kind="level" />
        </Stat>
        <Stat i={7} label="Ranked score" value={fmtInt(l.rankedScore)} long><Delta value={d.rankedScore} kind="score" /></Stat>
      </div>

      <article className="note field-notes">
        <h3>Also in the report</h3>
        <dl>
          <div><dt>Total score</dt><dd>{fmtInt(l.totalScore)}{d.totalScore ? <span className="delta good">+{fmtInt(d.totalScore)}</span> : null}</dd></div>
          <div><dt>Fruit caught</dt><dd>{fmtInt(l.totalHits)}{d.totalHits ? <span className="delta good">+{fmtInt(d.totalHits)}</span> : null}</dd></div>
          <div><dt>Medals (guild crests)</dt><dd>{fmtInt(l.medals)}</dd></div>
          <div><dt>Max combo</dt><dd>{fmtInt(l.maxCombo)}</dd></div>
          {gr && <div><dt>Grades</dt><dd>{['ss', 'ssh', 's', 'sh', 'a'].map((k) => {
            const pg = j.prev?.grades?.[k]; const dv = pg != null && gr[k] != null ? gr[k] - pg : 0;
            return `${k.toUpperCase()} ${gr[k] ?? 0}${dv ? ` (${dv > 0 ? '+' : ''}${dv})` : ''}`;
          }).join(' · ')}</dd></div>}
        </dl>
      </article>
    </section>
  );
}

export function Progress({ j }) {
  return (
    <section className="section" id="progress" aria-labelledby="progress-title">
      <SectionHead id="progress" kicker="Field notes" title="Progress" intro="Each guild report, plotted. A gap means the number was not written down, not that it was zero." />
      <div className="chart-grid">
        <Chart title="Global rank" snapshots={j.snapshots} field="globalRank" format={fmtInt} invert note="Higher on the chart is a better rank." />
        <Chart title="Performance" snapshots={j.snapshots} field="pp" format={(v) => `${fmtPp(Math.round(v * 100) / 100)}pp`} tickFormat={(v) => `${fmtInt(v)}pp`} />
        <Chart title="Accuracy" snapshots={j.snapshots} field="accuracy" format={fmtAcc} tickFormat={(v) => `${v.toFixed(1)}%`} />
        <Chart title="Play count" snapshots={j.snapshots} field="playCount" format={fmtInt} />
      </div>
    </section>
  );
}

export function Quests({ j, ctx }) {
  return (
    <section className="section" id="quests" aria-labelledby="quests-title">
      <SectionHead id="quests" kicker="Quest board" title="Quests" intro="Posted hunts up top, cleared quests and legendary kills below." ctx={ctx} page="quests" />
      <ol className="timeline">
        {j.openQuests.map((q) => (
          <li key={q.id ?? q.title} className="quest quest-open">
            <article className="note">
              <div className="quest-top"><p className="open-ribbon">{q.reached ? 'Clear!' : 'Posted'}</p><div><p className="quest-date">{fmtDate(q.date)}</p><h3>{q.title}</h3></div></div>
              <p>{q.details}</p>
              <p className="quest-progress">{q.percentLabel}</p>
              <Meter className="quest-track" pct={q.bar} label={`${q.title}. ${q.percentLabel}. Now ${q.currentLabel} toward ${q.targetLabel}.`} />
              <div className="goal-scale"><span>Now {q.currentLabel}</span><span>Goal {q.targetLabel}</span></div>
            </article>
          </li>
        ))}
        {j.milestones.map((m, k) => (
          <li key={`${m.date}-${m.slot}-${m.order}-${k}`} className={`quest${m.major ? ' quest-major' : ''}`}>
            <article className="note">
              <div className="quest-top">
                {m.major ? <p className="legendary-ribbon">Legendary</p> : <span className="done-seal">Clear!</span>}
                <div><p className="quest-date">{entryLabel(m)}</p><h3>{m.title}</h3></div>
              </div>
              {m.details && <p>{m.details}</p>}
              {m.photo && <img className="quest-photo" src={m.photo} alt="" loading="lazy" />}
            </article>
          </li>
        ))}
      </ol>
    </section>
  );
}

function BountyArt({ play }) {
  const src = play.screenshot || play.cover;
  const [bad, setBad] = useState(false);
  if (!src || bad) return <div className="art-fallback" aria-hidden="true"><Paw className="fallback-paw" /></div>;
  return <img className="bounty-art" src={src} alt={`Picture for ${play.map}`} referrerPolicy="no-referrer" loading="lazy" onError={() => setBad(true)} />;
}

const GRADE = { X: 'SS', XH: 'SS+', SH: 'S+' };

export function Bounties({ j, ctx }) {
  const [shown, setShown] = useState(12);
  return (
    <section className="section" id="bounties" aria-labelledby="bounties-title">
      <SectionHead id="bounties" kicker="Trophy wall" title="Legendary bounties" intro="Best catches pinned to the cork, heaviest carve first." ctx={ctx} page="bounties" />
      {j.plays.length === 0 ? <div className="empty"><p>The bounty board is empty.</p></div> : (
        <>
          <div className="bounty-grid">
            {j.plays.slice(0, shown).map((p, i) => (
              <article className="note bounty" key={`${p.map}-${p.difficulty}-${p.date}`}>
                {i === 0 && <p className="first-ribbon">Apex bounty</p>}
                <BountyArt play={p} />
                <p className="bounty-kicker">Legendary bounty</p>
                <h3>{p.map}</h3>
                <p className="bounty-diff">{p.difficulty} · ★ {p.stars?.toFixed(2)}</p>
                {tierFor(p.stars) && <p className="threat-badge" style={{ '--tier': tierFor(p.stars).color }}><span className="ts">{threatStars(tierFor(p.stars).threat)}</span>{tierFor(p.stars).rank}</p>}
                {p.mods?.length > 0 && <ul className="mod-row">{p.mods.map((m) => <li key={m}>{m}</li>)}</ul>}
                <dl className="bounty-stats">
                  <div><dt>Accuracy</dt><dd>{fmtAcc(p.accuracy)}</dd></div>
                  <div><dt>Carve (pp)</dt><dd>{fmtPp(p.pp)}</dd></div>
                  <div><dt>Combo</dt><dd>{fmtInt(p.maxCombo)}</dd></div>
                  <div><dt>Grade</dt><dd>{GRADE[p.scoreRank] ?? p.scoreRank}</dd></div>
                </dl>
                <p className="bounty-date">{fmtDate(p.date)}</p>
                {p.notes && <p className="bounty-notes">{p.notes}</p>}
              </article>
            ))}
          </div>
          {shown < j.plays.length && (
            <div className="more-row"><button className="more-btn" onClick={() => setShown((n) => n + 12)}>Unpin more bounties ({j.plays.length - shown} left)</button></div>
          )}
        </>
      )}
    </section>
  );
}

const CATS = [['all', 'All'], ['milestones', 'Milestones'], ['top-plays', 'Top plays'], ['setup', 'Setup']];

export function Gallery({ j, ctx }) {
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState(null);
  const dlg = useRef(null);
  const items = j.gallery.filter((g) => cat === 'all' || g.category === cat);
  useEffect(() => { const d = dlg.current; if (!d) return; if (open != null && !d.open) d.showModal(); if (open == null && d.open) d.close(); }, [open]);
  const cur = open != null ? items[open] : null;

  return (
    <section className="section" id="gallery" aria-labelledby="gallery-title">
      <SectionHead id="gallery" kicker="Hunt records" title="Gallery" intro="Proof of kill. Screens grouped into milestones, top plays, and setup." ctx={ctx} page="gallery" />
      <div className="gallery-tabs" role="tablist">
        {CATS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={cat === k} className={`tab${cat === k ? ' active' : ''}`} onClick={() => { setCat(k); setOpen(null); }}>
            {label} <span>{k === 'all' ? j.gallery.length : j.gallery.filter((g) => g.category === k).length}</span>
          </button>
        ))}
      </div>
      {items.length === 0 ? <div className="empty"><p>No shots here yet.</p></div> : (
        <div className="gallery-grid">
          {items.map((g, i) => (
            <button className="polaroid" key={g.src} onClick={() => setOpen(i)}>
              <img src={g.src} alt={g.alt} loading="lazy" />
              <span className="polaroid-meta"><span className="kicker">{g.category}</span><span>{g.caption}</span>{g.date && <span className="quest-date">{fmtDate(g.date)}</span>}</span>
            </button>
          ))}
        </div>
      )}
      <dialog className="lightbox" ref={dlg} onClose={() => setOpen(null)} onClick={(e) => e.target === dlg.current && setOpen(null)}>
        {cur && (
          <div className="lightbox-card">
            <img src={cur.src} alt={cur.alt} />
            <div className="lightbox-copy">
              <p>{cur.caption}</p>{cur.date && <p className="quest-date">{fmtDate(cur.date)}</p>}
              <div className="lightbox-controls">
                <button onClick={() => setOpen((open - 1 + items.length) % items.length)}>Previous</button>
                <button onClick={() => setOpen((open + 1) % items.length)}>Next</button>
                <button onClick={() => setOpen(null)}>Close</button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
