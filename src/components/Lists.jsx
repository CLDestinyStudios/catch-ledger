import { useEffect, useRef, useState } from 'react';
import { entryLabel, fmtAcc, fmtDate, fmtInt, fmtPp, splitMap } from '../lib/journal.js';
import { bandFor } from '../lib/modes.js';
import Miso from './Miso.jsx';

const floor1 = (v) => `${Math.floor(v * 10) / 10}%`;

export function Missions({ m, j }) {
  const [all, setAll] = useState(false);
  const list = all ? m.milestones : m.milestones.slice(0, 10);
  return (
    <section id="missions" aria-labelledby="missions-t">
      <div className="head"><div><h3 id="missions-t">Missions</h3><p>What's open, then everything already cleared.</p></div><Miso page="missions" m={m} j={j} /></div>
      {m.missions.length > 0 && (
        <ul className="missions">
          {m.missions.map((q) => (
            <li key={q.id} className="cutbox">
              <h4>{q.title}</h4>
              <p className="pct">{floor1(q.pct)}</p>
              <span className="blade" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(q.pct)} aria-label={q.title}><i style={{ width: `${q.pct}%` }} /></span>
              <p className="ends"><span>{q.now}</span><span>{q.goal}</span></p>
              <p className="fine">{q.details}</p>
            </li>
          ))}
        </ul>
      )}
      <ol className="stamps cutbox">
        {list.map((s, i) => (
          <li key={`${s.date}-${s.slot}-${s.order}-${i}`} className={s.major ? 'major' : ''}>
            <p className="when">{entryLabel(s)}</p>
            <div><h4>{s.title}</h4>{s.details && <p>{s.details}</p>}{s.photo && <img src={s.photo} alt="" loading="lazy" />}</div>
          </li>
        ))}
      </ol>
      {m.milestones.length > 10 && <p className="more"><button type="button" onClick={() => setAll(!all)}>{all ? 'Show the latest 10' : `Show all ${m.milestones.length}`}</button></p>}
    </section>
  );
}

function Cover({ p }) {
  const [bad, setBad] = useState(false);
  const src = p.screenshot || p.cover;
  return !src || bad ? <span className="cover blank" /> : <img className="cover" src={src} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setBad(true)} />;
}
const GRADE = { X: 'SS', XH: 'SS', SH: 'S' };

export function Plays({ m, j }) {
  const [shown, setShown] = useState(11);
  return (
    <section id="plays" aria-labelledby="plays-t">
      <div className="head"><div><h3 id="plays-t">Best plays</h3><p>Ranked by pp, straight from osu!.</p></div><Miso page="plays" m={m} j={j} /></div>
      {m.plays.length === 0 ? <p className="cutbox empty">No ranked plays here yet.</p> : (
        <ol className="plays">
          {m.plays.slice(0, shown).map((p, i) => {
            const [artist, title] = splitMap(p.map);
            const band = bandFor(m.id, p.stars);
            return (
              <li key={`${p.beatmapId}-${i}`} className={i === 0 ? 'cutbox first' : 'cutbox'}>
                <Cover p={p} />
                <div>
                  <h4>{title}</h4>
                  <p className="by">{artist}, <i>{p.difficulty}</i></p>
                  <p className="tags"><b>{p.stars?.toFixed(2)}★</b>{band && <span>{band.name}</span>}{p.mods?.map((x) => <span key={x} className="mod">{x}</span>)}</p>
                  <p className="pp">{fmtPp(p.pp)}<small>pp</small></p>
                  <p className="fine">{GRADE[p.scoreRank] ?? p.scoreRank} rank, {fmtAcc(p.accuracy)}, {fmtInt(p.maxCombo)}x, {fmtDate(p.date)}</p>
                  {p.notes && <p className="fine">{p.notes}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {shown < m.plays.length && <p className="more"><button type="button" onClick={() => setShown(shown + 12)}>Show 12 more of {m.plays.length}</button></p>}
    </section>
  );
}

const CATS = [['all', 'All'], ['milestones', 'Milestones'], ['top-plays', 'Top plays'], ['setup', 'Setup']];

export function Gallery({ m, j }) {
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState(null);
  const dlg = useRef(null);
  const count = (k) => (k === 'all' ? j.gallery.length : j.gallery.filter((g) => g.category === k).length);
  const items = j.gallery.filter((g) => cat === 'all' || g.category === cat);
  useEffect(() => { const d = dlg.current; if (!d) return; if (open != null && !d.open) d.showModal(); if (open == null && d.open) d.close(); }, [open]);
  const cur = open != null ? items[open] : null;
  const go = (k) => setOpen((open + k + items.length) % items.length);
  return (
    <section id="gallery" aria-labelledby="gallery-t">
      <div className="head"><div><h3 id="gallery-t">Gallery</h3><p>Every screenshot worth keeping, all modes together.</p></div><Miso page="gallery" m={m} j={j} /></div>
      <div className="tabs" role="group" aria-label="Filter screenshots">
        {CATS.filter(([k]) => count(k)).map(([k, label]) => <button type="button" key={k} aria-pressed={cat === k} onClick={() => { setCat(k); setOpen(null); }}>{label} {count(k)}</button>)}
      </div>
      <ul className="shots">
        {items.map((g, i) => <li key={g.src}><button type="button" onClick={() => setOpen(i)}><img src={g.src} alt={g.alt} loading="lazy" /><span>{g.caption}</span>{g.date && <small>{fmtDate(g.date)}</small>}</button></li>)}
      </ul>
      <dialog ref={dlg} onClose={() => setOpen(null)} onClick={(e) => e.target === dlg.current && setOpen(null)}>
        {cur && (
          <div>
            <img src={cur.src} alt={cur.alt} />
            <p>{cur.caption}</p>
            <p className="more"><button type="button" onClick={() => go(-1)}>Previous</button><button type="button" onClick={() => go(1)}>Next</button><button type="button" onClick={() => setOpen(null)}>Close</button></p>
          </div>
        )}
      </dialog>
    </section>
  );
}
