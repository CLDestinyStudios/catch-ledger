import { fmtInt as b, fmtPp as x, fmtAcc as S } from './journal.js';

const C = (v) => v.toLocaleString('en-US');
const P = {
  board: ['board'], quests: ['quests'], bounties: ['bounties'], gallery: ['gallery'],
  boardQuests: ['board', 'quests'], bountiesGallery: ['bounties', 'gallery'],
};
const quest = (e, re, fn) => { const q = e.openQuests.find((q) => re.test(q.title) && !q.reached); return q ? fn(q) : null; };
const recent = (e, re) => e.recentMilestones.find((m) => re.test(m.title));

const LINES = [
  // Fresh stamps from the latest sync day
  { pages: P.board, say: (e) => { const m = recent(e, /^broke top [\d,]+ glob/i); return m ? `${m.title.replace(/^Broke /, '').replace(/ glob.*/, '')} global is broken. I stamped it. You can gloat.` : null; } },
  { pages: P.board, say: (e) => { const m = recent(e, /^broke top [\d,]+ (US|[A-Z]{2})/); return m ? `${m.title.replace(/^Broke /, '')} is down too. I am going to run out of stamps.` : null; } },
  { pages: P.board, say: (e) => { const m = recent(e, /^broke [\d,]+pp/i); return m ? `${m.title.replace(/^Broke /, '')} is in the book. The seal is still a little smug.` : null; } },
  { pages: P.board, say: (e) => (e.recentMilestones.filter((m) => /^broke/i.test(m.title)).length >= 3 ? `Three marks in one damn day. I need a saucer of milk.` : null) },
  { pages: P.bounties, say: (e) => (recent(e, /^new #1 top play/i) && e.topPlay ? `${e.topPlay.name} just took the head bounty at ${x(e.topPlay.pp)}pp${e.secondPlay ? `. ${e.secondPlay.name}'s ${x(e.secondPlay.pp)}pp had a good run.` : '. I already moved the pin.'}` : null) },
  { pages: P.board, say: (e) => (recent(e, /^new #1 top play/i) && e.topPlay ? `New #1 on the bounty board: ${e.topPlay.name} at ${x(e.topPlay.pp)}pp. I moved the old pin myself.` : null) },
  { pages: P.board, say: (e) => (recent(e, /^level \d+ reached/i) ? `${recent(e, /^level \d+ reached/i).title.replace(' reached', '')}. I baked a very small cake.` : null) },
  { pages: P.bountiesGallery, say: (e) => (e.recentSs[0] ? `Fresh SS on ${e.recentSs[0]}. That one goes at the front.` : null) },

  // Board
  { pages: P.board, say: (e) => (e.placesSinceStart > 0 && e.sinceWhen ? `Nyah! ${b(e.placesSinceStart)} places since ${e.sinceWhen}!` : null) },
  { pages: P.board, say: (e) => (e.placesSinceStart > 0 && e.sinceWhen ? `${b(e.placesSinceStart)} places since ${e.sinceWhen}. The earliest pin on this board is getting lonely.` : null) },
  { pages: P.board, say: (e) => (e.globalRank == null ? null : `Global #${b(e.globalRank)}. The standing card can hardly hold still.`) },
  { pages: P.board, say: (e) => (e.countryRank == null ? null : `${e.country} #${b(e.countryRank)}. The country board is sweating.`) },
  { pages: P.board, say: (e) => (e.pp == null ? null : `${x(e.pp)}pp on the board. I counted twice. Still filthy.`) },
  { pages: P.board, say: (e) => (e.placesToday > 0 ? `${b(e.placesToday)} places today. I blinked and the rank just… moved.` : null) },
  { pages: P.board, say: (e) => (e.placesToday >= 100 ? `${b(e.placesToday)} places in a single day. The hunt is unhinged and I am living for it.` : null) },
  { pages: P.board, say: (e) => (e.placesToday < 0 ? `${b(Math.abs(e.placesToday))} places back today. The board still likes you. I checked.` : null) },
  { pages: P.board, say: (e) => (e.nextGlobalMark ? `${b(e.nextGlobalMark.places)} places from top ${b(e.nextGlobalMark.mark)}. I can see the mark from here.` : null) },
  { pages: P.board, say: (e) => (e.nextCountryMark ? `${b(e.nextCountryMark.places)} places from top ${b(e.nextCountryMark.mark)} ${e.country}. Close enough to tease you about it.` : null) },
  { pages: P.board, say: (e) => (e.accuracy == null ? null : `${S(e.accuracy)} accuracy on the ledger. The board looks sharp today.`) },
  { pages: P.board, say: (e) => (e.playCount == null ? null : `${C(e.playCount)} plays pinned in the book. The pages are getting thick.`) },
  { pages: P.board, say: (e) => (e.globalRank != null && e.pp != null ? `#${b(e.globalRank)} at ${x(e.pp)}pp. Yeah, the numbers are showing off.` : null) },
  { pages: P.board, say: (e) => (e.placesToday >= 50 ? `Holy shit the board is moving. I am pinning as fast as I can.` : `I am pinning as fast as I can. The cork can take it.`) },
  { pages: P.boardQuests, say: (e) => (e.goalTitle && e.goalRemaining > 0 ? `The ${e.goalTitle} hunt still has ${b(e.goalRemaining)} places on it. Not done. Not close to bored.` : null) },
  { pages: P.board, say: (e) => (e.globalRank == null ? `The board is clear. Pin a snapshot and I will cheer.` : null) },

  // Quests
  { pages: P.quests, say: (e) => (e.closestQuest ? `${e.closestQuest.title} is at ${e.closestQuest.percentLabel}. Closest hunt on the board, and I am watching it.` : null) },
  { pages: P.quests, say: (e) => (e.closestQuest ? `${e.closestQuest.percentLabel} on ${e.closestQuest.title}. Do not look at me like that. I just post the bounties.` : null) },
  { pages: P.quests, say: (e) => quest(e, /5\s*★\s*pass/i, (q) => `The 5★ pass is at ${q.percentLabel}, currently ${q.currentLabel}. Still pinned. Obviously.`) },
  { pages: P.quests, say: (e) => quest(e, /100\s*pp/i, (q) => `The 100pp play is ${q.percentLabel} there. ${q.currentLabel} is holding the top of the board.`) },
  { pages: P.quests, say: (e) => quest(e, /6\s*★\s*pass/i, (q) => `The 6★ pass sits at ${q.percentLabel}. Long contract. I left it up anyway.`) },
  { pages: P.quests, say: (e) => quest(e, /3\s*★\s*FC/i, (q) => `The 3★ FC is ${q.percentLabel} of the way, ${q.currentLabel} on the hook.`) },
  { pages: P.quests, say: (e) => { const n = e.openQuests.filter((q) => !q.reached).length; return n > 0 ? `${C(n)} hunt${n === 1 ? '' : 's'} still open on the quest board. I already lined up the pins.` : null; } },
  { pages: P.quests, say: (e) => (e.openQuests.length === 0 ? `No hunts posted yet. I will keep the pins warm.` : null) },

  // Bounties
  { pages: P.bounties, say: (e) => (e.topPlay?.pp == null ? null : `${e.topPlay.name} is the head bounty at ${x(e.topPlay.pp)}pp. Still the one to beat.`) },
  { pages: P.bounties, say: (e) => (e.topPlay?.pp != null && e.topPlay.stars != null ? `Head bounty: ${e.topPlay.name}, ${e.topPlay.stars.toFixed(2)}★, ${x(e.topPlay.pp)}pp. I put it at the top for a reason.` : null) },
  { pages: P.bounties, say: (e) => (e.secondPlay?.pp == null ? null : `${e.secondPlay.name} is right behind at ${x(e.secondPlay.pp)}pp. The board is stacked.`) },
  { pages: P.bounties, say: (e) => (e.bountyCount > 0 ? `${C(e.bountyCount)} legendary bounties on the cork. My paws are tired and I would do it again.` : `The bounty board is empty. Drop a catch and I will hang it.`) },
  { pages: P.bounties, say: (e) => (e.ssGrades > 0 ? `${C(e.ssGrades)} SS grades in the book. The cork looks expensive.` : null) },

  // Gallery
  { pages: P.gallery, say: (e) => (e.galleryCount > 0 ? `${C(e.galleryCount)} shots pinned in the gallery. Go on, stare. I already checked the pins.` : `No shots on the wall yet. I already saved a pin for the first one.`) },
  { pages: P.gallery, say: (e) => (e.galleryCount > 0 ? `Click a shot if you want. I will pretend I did not already look at them all.` : null) },
  { pages: P.gallery, say: (e) => (e.ssGrades > 0 ? `The SS wall is growing and I am not complaining.` : null) },

  // Anywhere
  { pages: 'all', say: () => `The pins are ready. I picked the shiny ones.` },
  { pages: 'all', say: () => `Guild cat on duty. The quest board does not nap, and neither do I. Much.` },
  { pages: 'all', say: () => `I will keep the ledger honest. You just keep dropping hunts on it.` },
  { pages: 'all', say: () => `If this cork could yell, it would. Lucky for you, I do the yelling.` },
  { pages: 'all', say: () => `The quest board missed you. I missed you slightly less. Do not tell the board.` },
  { pages: 'all', say: () => `I am not saying I decorated this myself. I am saying the paws have taste.` },
  { pages: 'all', say: () => `Hunting buddy reporting in. Whatever you queue, I will log it.` },
  { pages: 'all', say: () => `Go wander off if you want. I will still be here, judging. Lovingly.` },
  { pages: 'all', say: () => `Nyah. That is all. The numbers can speak for themselves.` },
  { pages: 'all', say: () => `Meow. Translation: the board looks good and I want credit.` },
  { pages: 'all', say: () => `The sync runs itself now. I still double-check it. Old habits.` },
];

const FALLBACK = 'The board is open. I already sharpened the pins.';

export function misoLines(ctx, page) {
  const out = [];
  for (const l of LINES) {
    if (l.pages !== 'all' && !l.pages.includes(page)) continue;
    let s;
    try { s = l.say(ctx); } catch { s = null; }
    if (s && s.trim() && !/undefined|NaN|null/.test(s)) out.push(s.trim());
  }
  return out.length ? out : [FALLBACK];
}
