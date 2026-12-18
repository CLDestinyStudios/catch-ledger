import { useEffect, useMemo, useState } from 'react';
import stats from '../data/stats.json';
import milestones from '../data/milestones.json';
import topPlays from '../data/topPlays.json';
import gallery from '../data/gallery.json';
import meta from '../data/meta.json';
import { buildJournal, misoContext } from './lib/journal.js';
import { Ears } from './components/Bits.jsx';
import { Board, Progress, Quests, Bounties, Gallery } from './components/Sections.jsx';
import Grounds from './components/Grounds.jsx';
import SyncButton from './components/SyncButton.jsx';

const NAV = [['board', 'Board'], ['progress', 'Progress'], ['grounds', 'Grounds'], ['quests', 'Quests'], ['bounties', 'Bounties'], ['gallery', 'Gallery']];

function useActiveSection() {
  const [active, setActive] = useState(() => (location.hash || '#board').slice(1));
  useEffect(() => {
    const els = NAV.map(([id]) => document.getElementById(id)).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (vis[0]) setActive(vis[0].target.id);
    }, { rootMargin: '-30% 0px -60% 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return active;
}

function syncedLabel(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return `Last guild report ${d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' })} PT`;
}

export default function App() {
  const j = useMemo(() => buildJournal({ stats, milestones, topPlays, gallery, meta }), []);
  const ctx = useMemo(() => misoContext(j), [j]);
  const active = useActiveSection();
  return (
    <div className="frame">
      <div className="cork">
        <a className="skip" href="#board">Skip to the board</a>
        <header className="masthead">
          <div className="mast-inner">
            <div className="brand">
              <Ears />
              <div>
                <p className="private-pill">Guild ledger</p>
                <h1>Catch Ledger</h1>
                <p className="brand-sub">Fruit hunter · {j.country} branch</p>
                {syncedLabel(meta.lastSync) && <p className="synced">{syncedLabel(meta.lastSync)}</p>}
                <SyncButton />
              </div>
            </div>
            <nav className="nav" aria-label="Sections">
              {NAV.map(([id, label]) => <a key={id} href={`#${id}`} className={`nav-link${active === id ? ' active' : ''}`} aria-current={active === id ? 'true' : undefined}>{label}</a>)}
            </nav>
          </div>
        </header>
        <main>
          <Board j={j} ctx={ctx} />
          <Progress j={j} />
          <Grounds j={j} ctx={ctx} />
          <Quests j={j} ctx={ctx} />
          <Bounties j={j} ctx={ctx} />
          <Gallery j={j} ctx={ctx} />
        </main>
        <footer className="footer">Guild ledger. Not indexed. No profile linked. Miso keeps the keys.</footer>
      </div>
    </div>
  );
}
