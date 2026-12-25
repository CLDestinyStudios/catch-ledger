import { useEffect, useMemo, useState } from 'react';
import stats from '../data/stats.json';
import topPlays from '../data/topPlays.json';
import osu from '../data/modes/osu.json';
import taiko from '../data/modes/taiko.json';
import mania from '../data/modes/mania.json';
import milestones from '../data/milestones.json';
import campaign from '../data/campaign.json';
import gallery from '../data/gallery.json';
import meta from '../data/meta.json';
import { buildJournal, fmtInt } from './lib/journal.js';
import { modeById, modeBySlug } from './lib/modes.js';
import Hero from './components/Hero.jsx';
import Stand, { Lines } from './components/Stand.jsx';
import Stars from './components/Stars.jsx';
import { Missions, Plays, Gallery } from './components/Lists.jsx';
import { Drift } from './components/Art.jsx';
import SyncButton from './components/SyncButton.jsx';

const LINKS = [['line', 'Line'], ['stars', 'Stars'], ['missions', 'Missions'], ['plays', 'Plays'], ['gallery', 'Gallery']];
const fromHash = () => modeBySlug(location.hash.slice(1))?.id ?? 'fruits';

function synced(iso) {
  if (!iso) return null;
  return `Synced ${new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' })} PT`;
}

export default function App() {
  const j = useMemo(() => buildJournal({ stats, topPlays, modes: { osu, taiko, mania }, milestones, campaign, gallery, meta }), []);
  const [mode, setMode] = useState(fromHash);
  const [swipe, setSwipe] = useState(0);
  const m = j.byId[mode];

  useEffect(() => {
    const on = () => { const next = modeBySlug(location.hash.slice(1)); if (next) setMode(next.id); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { document.querySelector('meta[name=theme-color]')?.setAttribute('content', modeById(mode).theme); }, [mode]);

  const pick = (id, jump) => {
    if (id !== mode) { setMode(id); setSwipe((n) => n + 1); history.replaceState(null, '', `#${modeById(id).slug}`); }
    if (jump) requestAnimationFrame(() => document.getElementById('world')?.scrollIntoView());
  };
  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView();

  return (
    <>
      <a className="skip" href="#world" onClick={(e) => { e.preventDefault(); scrollTo('world'); }}>Skip to {m.name}</a>
      <header className="top">
        <h1>Catch Ledger</h1>
        <div><p>{synced(meta.lastSync)}</p><SyncButton /></div>
      </header>
      <Hero j={j} active={mode} onPick={(id) => pick(id, true)} />
      <div className="world" id="world" data-mode={mode}>
        {swipe > 0 && <div className="swipe" key={swipe} aria-hidden="true" />}
        <Drift mode={mode} />
        <nav className="modes" aria-label="Mode">
          {j.modes.map((x) => <button type="button" key={x.id} className={x.id} aria-pressed={mode === x.id} onClick={() => pick(x.id, true)}><b>{x.name}</b><span>#{fmtInt(x.climb.rank)}</span></button>)}
        </nav>
        <main key={mode}>
          <Stand m={m} j={j} />
          <nav className="links" aria-label="Sections">{LINKS.map(([id, label]) => <button type="button" key={id} onClick={() => scrollTo(id)}>{label}</button>)}</nav>
          <Lines m={m} />
          <Stars m={m} j={j} />
          <Missions m={m} j={j} />
          <Plays m={m} j={j} />
          <Gallery m={m} j={j} />
        </main>
        <footer>A fan-made color scheme and a very real cat. Not affiliated with osu! or RWBY.</footer>
      </div>
    </>
  );
}
