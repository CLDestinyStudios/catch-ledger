import { fmtInt as n, fmtPp as pp, fmtAcc as acc, fmtShort, songOf } from './journal.js';

// Everything Miso can say. Each line gets (m = the mode on screen, j = the whole journal)
// and returns null when it would not be true right now.
const f2 = (v) => v.toFixed(2);
const fresh = (m, re) => m.recentMilestones.find((x) => re.test(x.title));
const days = (m) => (m.slip ? Math.floor(m.climb.cushion / m.slip) : null);

const STAND = [
  // the campaign
  (m, j) => (j.inside < 4 ? `${j.inside} of 4 are down to 5 digits. I already picked a spot on the wall for the rest.` : `Four for four. Every single one. I'm going to scream into my cape.`),
  (m, j) => (j.left > 0 ? `${n(j.left)} places left across everything. That sounds like a lot. It's just one map, a bunch of times.` : null),
  (m) => (m.climb.left > 0 ? `${m.name} has six digits. I want the first one gone.` : null),
  (m) => (m.climb.left > 0 ? `${n(m.climb.left)} places to cut in ${m.name}. I sharpened something. Don't ask what.` : null),
  (m) => (m.climb.next && m.climb.next.to !== m.climb.target ? `Forget the big number. Break ${n(m.climb.next.to)} first, then we'll talk.` : null),
  (m) => (m.climb.closed > 0 && !m.climb.heldFromStart ? `${n(m.climb.closed)} places closed since the start line. That's real. That happened.` : null),
  (m) => (m.climb.closed < 0 && !m.climb.inside ? `You're ${n(-m.climb.closed)} behind the start line. It slid while you were off playing something else. Rude of it.` : null),
  (m) => (m.climb.inside && m.id !== 'fruits' ? `${m.name} is already in with ${n(m.climb.cushion)} places to spare. Sneaky. I like sneaky.` : null),
  (m) => (m.climb.inside && m.id !== 'fruits' && days(m) ? `Leave ${m.name} alone and it slips about ${n(m.slip)} places a day. The cushion lasts around ${n(days(m))} days. I'm counting.` : null),
  (m) => (!m.climb.inside && m.slip ? `${m.name} drops about ${n(m.slip)} places on a day you skip it. The ladder doesn't nap. Unlike me.` : null),
  (m) => (m.jump && m.jump.gain >= 1000 ? `${n(m.jump.gain)} places in one day on ${fmtShort(m.jump.date)}! Do that again. I wasn't filming.` : null),
  // catch
  (m) => (m.id === 'fruits' && m.latest?.globalRank < 10000 ? `Four digits in Catch. You overshot the goal. Show-off.` : null),
  (m) => (m.id === 'fruits' && m.latest?.totalHits ? `${n(m.latest.totalHits)} fruit caught. I ate four. Nobody can prove it.` : null),
  (m) => (m.id === 'fruits' ? `Catch is home. The other three are away games.` : null),
  // standard
  (m) => (m.id === 'osu' ? `Standard: click the circles. I tried it with paws. We don't discuss the results.` : null),
  (m) => { if (m.id !== 'osu' || !m.plays.length) return null; const dt = m.plays.filter((p) => p.mods?.some((x) => x === 'DT' || x === 'NC')).length; return dt >= 50 ? `${dt} of your top ${m.plays.length} in Standard are Double Time. Do you own a slow setting?` : null; },
  (m) => (m.id === 'osu' && m.latest?.playCount ? `${n(m.latest.playCount)} plays in Standard. The tablet deserves a medal and a nap.` : null),
  // taiko
  (m) => (m.id === 'taiko' ? `Taiko is a drum. You hit it. Finally, a mode I understand.` : null),
  (m) => (m.id === 'taiko' && m.latest?.playCount < 500 ? `${n(m.latest.playCount)} plays and it's already 5 digits. Imagine if you actually tried.` : null),
  // mania
  (m) => (m.id === 'mania' ? `Mania is falling notes. I batted at the screen for an hour. No regrets.` : null),
  (m) => (m.id === 'mania' && m.latest?.playCount < 1000 ? `Only ${n(m.latest.playCount)} plays in Mania. Every session moves this number a silly amount right now.` : null),
  // numbers
  (m) => (m.latest?.pp != null ? `${pp(m.latest.pp)}pp. I counted twice and then a third time for fun.` : null),
  (m) => (m.delta.pp > 0 ? `+${pp(m.delta.pp)}pp since the last sync. I felt that in my whiskers.` : null),
  (m) => (m.delta.globalRank >= 100 ? `${n(m.delta.globalRank)} people just got passed. They didn't hear you coming.` : null),
  (m) => (m.delta.playCount >= 50 ? `${n(m.delta.playCount)} plays since the last sync?! Drink some water. That's an order.` : null),
  (m) => (m.latest?.accuracy >= 98 ? `${acc(m.latest.accuracy)} accuracy. Petal-perfect. I made that word up and I'm keeping it.` : null),
  (m) => (m.latest?.accuracy < 90 ? `${acc(m.latest.accuracy)} accuracy. We'll fix it. Slower map, cleaner cut.` : null),
  (m) => (m.latest?.levelProgress >= 85 ? `Level ${m.latest.level + 1} is ${100 - m.latest.levelProgress}% away. One good session. Go.` : null),
  (m) => (m.peak && m.latest?.globalRank && m.peak.rank < m.latest.globalRank * 0.97 ? `Your best ever here was #${n(m.peak.rank)}. You've stood there before. You know the way.` : null),
  // fresh stamps
  (m) => { const x = fresh(m, /^broke top [\d,]+ glob/i); return x ? `${x.title}! Stamped it. Gloating is allowed.` : null; },
  (m) => (fresh(m, /^5 digits in/i) ? `FIVE DIGITS! The first digit is on the floor! I'm keeping it!` : null),
  (m) => (fresh(m, /^new #1 top play/i) && m.plays[0] ? `New best play: ${songOf(m.plays[0])}, ${pp(m.plays[0].pp)}pp. The old one is sulking.` : null),
  (m) => { const x = fresh(m, /^SS on/); return x ? `A fresh SS. Not one miss. I'm framing it.` : null; },
];

const STARS = [
  (m) => (m.stars.home ? `${m.stars.home.count} of your top ${m.stars.total} sit in ${m.stars.home.name}. Cozy in there, huh.` : null),
  (m) => (m.stars.hardest ? `Hardest one on the board: ${songOf(m.stars.hardest)} at ${f2(m.stars.hardest.stars)}★. Teeth and everything.` : null),
  (m) => (m.stars.hardestSS ? `Your hardest SS is ${songOf(m.stars.hardestSS)}, ${f2(m.stars.hardestSS.stars)}★. Flawless. I checked every note.` : null),
  (m) => (m.stars.hardestS ? `Highest S: ${f2(m.stars.hardestS.stars)}★ on ${songOf(m.stars.hardestS)}. Push that line and the rank follows.` : null),
  (m) => (m.stars.total && !m.stars.hardestS ? `No S in the top plays here yet. The first one gets confetti. I bought the confetti.` : null),
  (m) => (m.stars.next ? `Nothing in ${m.stars.next.name} yet. It starts at ${m.stars.next.min}★. I'm just saying it out loud.` : null),
  (m) => (m.stars.avg ? `Your top plays average ${f2(m.stars.avg)}★. Nudge it up a tenth and watch what happens.` : null),
  () => `Up and to the right is where the scary people live. You're walking that way.`,
  () => `Big dots pay big pp. Small dots are practice wearing a costume.`,
  () => `Same accuracy, more stars. That's the whole secret. Don't tell the others.`,
];

const MISSIONS = [
  (m) => { const q = [...m.missions].sort((a, b) => b.pct - a.pct)[0]; return q ? `Closest one is "${q.title}", ${Math.floor(q.pct)}% there. I'm staring at it.` : null; },
  (m) => (m.missions.length ? `Clear one and a meaner one takes its place. That's the deal.` : `No open missions here. Just hold the line.`),
  (m) => (m.milestones.length > 3 ? `${m.milestones.length} stamps in ${m.name}. I lick every stamp. Do not ask.` : null),
  (m) => (m.milestones.length <= 3 ? `This page is mostly empty. That's the exciting part.` : null),
  (m) => (m.id === 'fruits' ? `The 6★ pass is still up there. One day you'll wreck it and I'll pretend I always knew.` : null),
  () => `Miss a combo, shake it off, queue it again. Capes are heavy, moods don't have to be.`,
];

const PLAYS = [
  (m) => (m.plays[0] ? `${songOf(m.plays[0])} at ${pp(m.plays[0].pp)}pp is the one to beat.` : `Nothing here yet. Play one map and I'll hang it up.`),
  (m) => (m.plays[1] && m.plays[0].pp - m.plays[1].pp < 5 ? `Only ${pp(Math.round((m.plays[0].pp - m.plays[1].pp) * 100) / 100)}pp between first and second. Tight.` : null),
  (m) => (m.plays[1] && m.plays[0].pp - m.plays[1].pp >= 15 ? `First place is ${pp(Math.round((m.plays[0].pp - m.plays[1].pp) * 100) / 100)}pp clear of second. It's getting lonely up there.` : null),
  (m) => (m.plays.some((p) => /this will be the day/i.test(p.map)) ? `This Will Be the Day made the list. Obviously. It had to.` : null),
  (m) => (m.plays.length >= 100 ? `A full hundred. Anything new has to knock one out. Brutal. I love it.` : null),
  (m) => (m.plays.length > 0 && m.plays.length < 50 ? `Only ${m.plays.length} plays on the board, so nearly anything you set here counts. Free pp!` : null),
  () => `Your best play is worth full price. Number twenty is worth about 38% of itself. Aim high.`,
];

const GALLERY = [
  (m, j) => (j.gallery.length ? `${j.gallery.length} shots on the wall. I dusted them. With my tail.` : null),
  () => `Screenshots don't lie. Friends do. Take the screenshot.`,
  () => `The first one from Standard, Taiko or Mania gets the good frame.`,
];

const ANYWHERE = [
  () => `New outfit. Black and red. Tell me I look dangerous.`,
  () => `The cape changes color with the mode. I have four. I have a system.`,
  () => `I'm not small. I'm concentrated.`,
  () => `I made snacks. They're fish. They give +10 accuracy. Probably.`,
  () => `Wrist check. Water check. Okay, go be terrifying.`,
  () => `If a note gets past you I will chase it down personally.`,
  () => `Red, white, black, yellow. Four colors, one you, zero excuses.`,
  () => `I practiced my landing pose. I landed on the keyboard. It counted.`,
  () => `One more map. No, a real one more map. Fine, ten.`,
  () => `My special power is sitting on your tablet at the worst moment.`,
  () => `There are petals in the keyboard again. Not sorry.`,
  () => `The sync runs itself every four hours. I still watch it. Trust issues.`,
  () => `Tap me again. I have so many of these.`,
  () => `Being brave is just queueing it again while your hand hurts a little. Stop if it hurts a lot.`,
  () => `Fairy tales have wolves. Ladders have six digits. Same thing.`,
  () => `I'm the brains. You're the hands. The hands are doing great.`,
  () => `Every rank on here was worse once. Even the pretty one.`,
  () => `I believe in you an embarrassing amount.`,
  () => `Dramatic entrance rehearsed. Someone turn on the wind.`,
  () => `Nyah. That one's free.`,
];

const PAGES = { stand: STAND, stars: STARS, missions: MISSIONS, plays: PLAYS, gallery: GALLERY };

export function misoLines(page, m, j) {
  const run = (list) => list.map((fn) => { try { return fn(m, j); } catch { return null; } }).filter((s) => s && !/undefined|NaN|null/.test(s));
  const own = run(PAGES[page] ?? []);
  return page === 'stand' ? [...own, ...run(ANYWHERE)] : own.length ? own : run(ANYWHERE);
}
