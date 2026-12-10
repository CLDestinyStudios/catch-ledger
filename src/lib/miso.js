import { fmtInt as b, fmtPp as x, fmtAcc as S } from './journal.js';

const C = (v) => v.toLocaleString('en-US');
const P = {
  board: ['board'], quests: ['quests'], bounties: ['bounties'], gallery: ['gallery'], grounds: ['grounds'],
  boardQuests: ['board', 'quests'], bountiesGallery: ['bounties', 'gallery'], groundsBounties: ['grounds', 'bounties'],
};
const f2 = (v) => v.toFixed(2);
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

  // ---------- Guild report (board) ----------
  { pages: P.board, say: (e) => (e.ppGain > 0 ? `+${x(e.ppGain)}pp since the last report. I weighed it. It's heavy.` : null) },
  { pages: P.board, say: (e) => (e.ppGain >= 50 ? `${x(e.ppGain)}pp in one report?! Who let you hunt that hard. Me. I did.` : null) },
  { pages: P.board, say: (e) => (e.rankGain > 0 ? `${b(e.rankGain)} hunters passed since the last report. They did not see you coming.` : null) },
  { pages: P.board, say: (e) => (e.rankGain >= 500 ? `${b(e.rankGain)} places in one report. The guild is asking questions. I am telling them nothing.` : null) },
  { pages: P.board, say: (e) => (e.playsGain > 0 ? `${C(e.playsGain)} hunts since the last report. My paws hurt from stamping.` : null) },
  { pages: P.board, say: (e) => (e.playsGain >= 200 ? `${C(e.playsGain)} hunts?! Did you sleep? Do not answer that. Eat something.` : null) },
  { pages: P.board, say: (e) => (e.accGain > 0.1 ? `Accuracy up ${f2(e.accGain)}%. Your aim is getting scary. I like scary.` : null) },
  { pages: P.board, say: (e) => (e.accGain < -0.05 ? `Accuracy dipped ${f2(Math.abs(e.accGain))}%. Farming harder maps does that. Worth it.` : null) },
  { pages: P.board, say: (e) => (e.level != null ? `HR ${e.level}. The guild hall bouncer finally nods at you.` : null) },
  { pages: P.board, say: (e) => (e.levelProgress >= 80 ? `HR ${e.level + 1} is ${100 - e.levelProgress}% away. One good session. Go.` : null) },
  { pages: P.board, say: (e) => (e.levelProgress != null && e.levelProgress < 10 ? `Fresh HR ${e.level}. The ink on your guild card is still wet.` : null) },
  { pages: P.board, say: (e) => (e.daysHunting > 0 ? `${C(e.daysHunting)} days of hunting logged. I have been here for every single one. You are welcome.` : null) },
  { pages: P.board, say: (e) => (e.reports > 0 ? `${C(e.reports)} guild reports filed. The filing cabinet is mostly fur now.` : null) },
  { pages: P.board, say: (e) => (e.playTimeHours ? `${C(e.playTimeHours)} hours in the field. That is a lot of fruit. I counted. Some of it.` : null) },
  { pages: P.board, say: (e) => (e.totalHits ? `${C(e.totalHits)} fruit caught. I ate four. Nobody can prove it.` : null) },
  { pages: P.board, say: (e) => (e.maxCombo ? `Longest chain: ${C(e.maxCombo)}. Nyah, that was a proper hunt.` : null) },
  { pages: P.board, say: (e) => (e.grades ? `${C(e.grades.s + (e.grades.sh ?? 0))} S ranks on the card. The guild polishes them on Sundays.` : null) },
  { pages: P.board, say: (e) => (e.goalRemaining > 0 && e.goalRemaining <= 500 ? `${b(e.goalRemaining)} places from the Urgent Quest. I can smell it. Smells like victory and fish.` : null) },
  { pages: P.board, say: (e) => (e.goalRemaining > 500 && e.goalRemaining <= 2000 ? `The Urgent Quest is ${b(e.goalRemaining)} places out. That's a few good nights. Pack supplies.` : null) },
  { pages: P.board, say: (e) => (e.globalRank != null && e.globalRank <= 10000 ? `Top 10,000. Hunter class. I had a speech ready and I forgot it. Nyah.` : null) },

  // ---------- Hunting grounds ----------
  { pages: P.grounds, say: (e) => (e.grounds?.comfort ? `${e.grounds.comfort.rank} is home turf: ${e.grounds.comfort.count} of your top ${e.grounds.total}. Comfy. Suspiciously comfy.` : null) },
  { pages: P.grounds, say: (e) => (e.grounds?.comfort ? `You have turned the ${e.grounds.comfort.beast} into a snack bar. Time to bully something bigger.` : null) },
  { pages: P.grounds, say: (e) => (e.grounds?.frontier ? `Frontier kill: ${e.grounds.frontier.name} at ${f2(e.grounds.frontier.stars)}★. That's ${e.grounds.frontier.rank} ground. Respect.` : null) },
  { pages: P.grounds, say: (e) => (e.grounds?.topSS ? `Hardest SS on the wall: ${e.grounds.topSS.name}, ${f2(e.grounds.topSS.stars)}★. Not a single fruit dropped. Filthy.` : null) },
  { pages: P.grounds, say: (e) => (e.grounds?.topS ? `Highest S: ${e.grounds.topS.name} at ${f2(e.grounds.topS.stars)}★. Push that line and the pp follows.` : null) },
  { pages: P.grounds, say: (e) => (e.grounds?.avgStars ? `Average threat across the top ${e.grounds.total}: ${f2(e.grounds.avgStars)}★. Every hundredth of a star is earned. I checked.` : null) },
  { pages: P.grounds, say: (e) => (e.grounds?.next ? `No ${e.grounds.next.rank} kills on the board yet. ${e.grounds.next.beast} start at ${e.grounds.next.min}★. I'm just saying.` : null) },
  { pages: P.grounds, say: (e) => (e.grounds?.highTierKills > 0 ? `${C(e.grounds.highTierKills)} Master Rank or worse in the top ${e.grounds.total}. Those are the carves that pay rent.` : null) },
  { pages: P.grounds, say: (e) => (e.grounds?.highTierKills === 0 ? `Zero Master Rank kills in the top plays. That's the next hunting ground, hunter.` : null) },
  { pages: P.grounds, say: (e) => (e.grounds?.sharpest ? `Cleanest blade is in ${e.grounds.sharpest.rank}: ${S(e.grounds.sharpest.acc)} average. Take that aim up a tier.` : null) },
  { pages: P.grounds, say: () => `Big dots are big carves. Gold dots are SS. Pink is S. I color-coded it myself. With my paws.` },
  { pages: P.grounds, say: () => `Up and right is where legends live. You're crawling that way. Keep crawling.` },
  { pages: P.grounds, say: () => `Higher stars, same accuracy. That's the whole game. That's the secret. Don't tell anyone.` },
  { pages: P.groundsBounties, say: () => `Every tier has a prize. Some are just angrier than others.` },

  // ---------- Quests (more) ----------
  { pages: P.quests, say: (e) => (e.closestQuest?.pct >= 90 ? `${e.closestQuest.title} is basically dead. Finish it before it limps off the map.` : null) },
  { pages: P.quests, say: () => `Quest board refreshes itself now. Clear one and I post a meaner one. That's the deal.` },
  { pages: P.quests, say: () => `Gold border means legendary. I am very strict about the gold border.` },
  { pages: P.quests, say: () => `Every cleared quest gets a stamp. I lick the stamp. Do not ask.` },
  { pages: P.quests, say: (e) => (e.recentMilestones.length >= 5 ? `${C(e.recentMilestones.length)} stamps in one report. My tongue is tired. Worth it.` : null) },
  { pages: P.quests, say: () => `The 6★ contract has been on the board forever. One day it comes down. I've already picked the pin.` },

  // ---------- Bounties (more) ----------
  { pages: P.bounties, say: (e) => (e.topPlay && e.secondPlay && e.topPlay.pp - e.secondPlay.pp >= 15 ? `The apex bounty is ${x(e.topPlay.pp - e.secondPlay.pp)}pp clear of second place. Nothing is catching it soon.` : null) },
  { pages: P.bounties, say: (e) => (e.topPlay && e.secondPlay && e.topPlay.pp - e.secondPlay.pp < 5 ? `Only ${x(e.topPlay.pp - e.secondPlay.pp)}pp between first and second. Tight hunt at the top.` : null) },
  { pages: P.bounties, say: () => `The heaviest carves hang highest. The rest wait their turn.` },
  { pages: P.bounties, say: () => `I polished every trophy. Some of them twice. The pink ones three times.` },
  { pages: P.bounties, say: (e) => (e.bountyCount >= 100 ? `A full hundred on the wall. Anything new has to knock one off. Brutal. I love it.` : null) },
  { pages: P.bounties, say: () => `Threat badges tell you how mean the monster was. The pp tells you how hard you made it pay.` },

  // ---------- Gallery (more) ----------
  { pages: P.gallery, say: () => `Proof of kill. Hunters lie, screenshots do not.` },
  { pages: P.gallery, say: () => `Send the result screen to the ledger and I'll frame it. Proper frame. Not the cheap one.` },

  // ---------- Guild cat flavor (anywhere) ----------
  { pages: 'all', say: () => `Supplies check: water, snacks, wrist warmed up. Okay. Go hunt.` },
  { pages: 'all', say: () => `I cooked you a meal. It is mostly fish. It gives +10 accuracy. Probably.` },
  { pages: 'all', say: () => `Do not cart. Carting is embarrassing. For both of us.` },
  { pages: 'all', say: () => `I sharpened your catcher. It is a plate. I sharpened the plate.` },
  { pages: 'all', say: () => `Guild cat motto: catch everything, drop nothing, nap after.` },
  { pages: 'all', say: () => `If a fruit gets away I will personally chase it.` },
  { pages: 'all', say: () => `The other guild cats keep asking about you. I tell them you're mine.` },
  { pages: 'all', say: () => `Hunt hard, log everything, gloat responsibly. Mostly that middle one.` },
  { pages: 'all', say: () => `I filed the paperwork. By "filed" I mean I sat on it. It's filed.` },
  { pages: 'all', say: () => `Tap me again. I have more. I always have more.` },
  { pages: 'all', say: () => `No mercy for the beatmap. Some mercy for the wrist.` },
  { pages: 'all', say: () => `The guild hall smells like victory. And fish. Mostly fish.` },
  { pages: 'all', say: () => `Small monsters build the hunter. Big monsters build the legend.` },
  { pages: 'all', say: () => `A clean kill beats a lucky kill. I count both, though. I am generous.` },
  { pages: 'all', say: () => `I did not nap on the ledger. The ledger napped on me.` },
  { pages: 'all', say: () => `Whisker report: the vibes are excellent and the numbers are going the right way.` },
  { pages: 'all', say: () => `Ask me how the hunt is going. Don't. I'll tell you anyway. It's going great.` },
  { pages: 'all', say: () => `I'd fight a 6★ for you. I'd lose. But I'd fight it.` },
  { pages: 'all', say: () => `Hydrate, hunter. The guild does not accept dehydrated legends.` },
  { pages: 'all', say: () => `Every pin on this cork is a hunt you won. Look at all those pins.` },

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
