// The mega structures of the open sea: what they cost, what they want around them and what they can do. Pure rules without a state of their own: a figure carries how far its building is.
// To add another: an entry in MEGA, its model in models/mega.js and its words in pl.js. An ability that is no love or money a day asks powerOf() where it takes effect, as House does for the Cathedral.
import { tx, tr } from '../language/lang.js';

/** The four stages. Each costs a quarter of the money when the player begins it, and goods on STAGE_DAYS days. */
export const STAGES = [
  { name: 'Foundations', done: 'The foundations are laid. The walls can begin.' },
  { name: 'Walls', done: 'The walls are up. The roof can begin.' },
  { name: 'Roof', done: 'The roof is on. The decoration can begin.' },
  { name: 'Decoration', done: 'It is finished!' },
];
export const STAGE_DAYS = 5;
const AROUND = 2; // how many tiles away what it wants may stand
const HALF = 0.5; // strength without all of that

// Love a day for every different keepsake and find; how much of the noise the bells drown, and love a day for every level of every home; the games.
const SHOWN = 5, DROWNED = 0.8, CHIME = 0.15;
const BLOOM = 8; // love a day for every kind of plant
const GAMES = { days: 8, love: 0.24, income: 0.25, price: 2 }; // as a festival: love for every inhabitant, income a share on top, price in days of income
const BALL = { days: 8, love: 0.24, price: 1 }; // the same for the winter ball, which earns nothing
const QUEEN = { days: 2, love: 0.25 }; // what the Storm Queen adds: days of love to a festival, love as a share to the games and the ball. They fill most of a season already

/** Everything different that a gallery can show. Finds come with the open sea; a rival has neither. */
const shownIn = g => Object.values(g.reign?.keepsakes ?? {}).filter(n => n > 0).length + new Set(g.finds ?? []).size;

/** What a botanical garden counts, each kind once. */
export const GREENERY = ['Tree', 'Conifer', 'Cherry', 'Walnut', 'Wheat', 'Clover', 'Wildflowers', 'Heather', 'Vineyard', 'GreatOak', 'TeaGarden', 'AncientTree', 'Treehouse'];
/** The kinds of plants in a kingdom. A treehouse stands on an ancient tree. */
const plantsOf = g => new Set(g.figures.filter(f => GREENERY.includes(f.type)).map(f => f.type === 'Treehouse' ? 'AncientTree' : f.type)).size;

// size: the tiles, see TYPES. land: the kind of island, none: any of the open sea. price: all four stages together. goods: units a day while it is built.
// each: it only works for its own island, so several of a kind do not get in each other's way.
// wants: what has to stand near it for its full strength: at least n of these types. work: what it gives a day, as in TYPES, power: 0.5 or 1.
export const MEGA = {
  Gallery: {
    size: [1, 4], land: 'ruins', price: 150000, goods: { Stone: 10, Glass: 5 },
    wants: [{ what: 'a museum', n: 1, types: ['Museum'] }, { what: '3 patches of flowers', n: 3, types: ['Clover', 'Wildflowers', 'Heather'] }],
    work: (g, f, add, power) => add(f, 0, SHOWN * shownIn(g) * power),
    describe: () => tx`Shows your treasures: ${SHOWN}% love a day for every different keepsake and find you own.`,
  },
  Cathedral: {
    size: [3, 4], price: 300000, goods: { Stone: 20, Glass: 10 },
    wants: [{ what: 'a plaza', n: 1, types: ['Plaza'] }, { what: '3 houses', n: 3, types: ['House'] }],
    work: (g, f, add, power) => add(f, 0, CHIME * power * g.figures.reduce((n, o) => o.type === 'House' ? n + o.level : n, 0)),
    describe: () => tx`Its bells reach every island: noise takes ${DROWNED * 100}% less love from homes, and every house gives ${CHIME}% love a day per level.`,
  },
  Colosseum: {
    size: [4, 4], land: 'volcano', price: 400000, goods: { Stone: 20, Iron: 5 },
    wants: [{ what: 'an inn', n: 1, types: ['Inn'] }, { what: '4 pieces of road', n: 4, types: ['Road'] }],
    describe: () => tx`Hold games here once a season: ${GAMES.days} days of joy for the whole kingdom.`,
  },
  GreatTreehouse: {
    label: 'Great treehouse', size: [3, 3], land: 'forest', price: 200000, goods: { Timber: 40, Cloth: 5 }, each: true,
    wants: [{ what: '3 ancient trees', n: 3, types: ['AncientTree', 'Treehouse'] }],
    describe: () => tx`Homes on its island are never crowded: however large the kingdom grows, people there cost as little love as in a small town.`,
  },
  BotanicalGarden: {
    label: 'Botanical garden', size: [3, 3], land: 'springs', price: 250000, goods: { Glass: 10, Stone: 10 },
    wants: [{ what: 'a pond', n: 1, types: ['Pond'] }, { what: '3 patches of flowers', n: 3, types: ['Clover', 'Wildflowers', 'Heather'] }],
    work: (g, f, add, power) => add(f, 0, BLOOM * plantsOf(g) * power),
    describe: () => tx`Every plant of the kingdom grows here: ${BLOOM}% love a day for every different kind you have, from trees and flowers to wheat, grapes and tea.`,
  },
  IcePalace: {
    label: 'Ice palace', size: [3, 3], land: 'snowy', price: 250000, goods: { Glass: 10, Timber: 10 },
    wants: [{ what: 'a sledge run', n: 1, types: ['SledgeRun'] }, { what: '3 houses', n: 3, types: ['House'] }],
    describe: () => tx`Hold a ball here once every winter: ${BALL.days} days of joy, and no home is cold until spring.`,
  },
  StormPalace: {
    label: 'Storm Palace', size: [5, 5], land: 'storm', price: 1000000, goods: { Stone: 20, Glass: 10, Pearls: 5 },
    wants: [{ what: 'a plaza', n: 1, types: ['Plaza'] }, { what: '4 patches of flowers or cherry trees', n: 4, types: ['Clover', 'Wildflowers', 'Heather', 'RoseBed', 'Cherry'] }],
    describe: () => tx`The Storm Queen lives here and comes to your feasts. Festivals last ${QUEEN.days} days longer: days of love, without extra money. Games and winter balls bring ${QUEEN.love * 100}% more love. Only the land beside her castle has room for it.`,
  },
};
/** The same as entries of TYPES. mega: one of these on an island, and only on those of the open sea. */
export const megaTypes = Object.fromEntries(Object.entries(MEGA).map(([type, m]) => [type, {
  ...(m.label && { label: m.label }), category: 'Mega', mega: true, love: 0, road: true, dearer: 1, cost: [m.price / STAGES.length], noLevels: true, size: m.size, stages: STAGES.length, ...(m.land && { land: m.land }), reach: () => AROUND,
  work: (g, f, add) => { const power = m.work && powerOf(g, f); if (power) m.work(g, f, add, power); }, describe: m.describe,
}]));

/** Whether the open sea has begun for this kingdom; before that nobody hears of mega structures. */
export const seaIsOpen = g => g.openSea?.() ?? false;

// ---------- what it can do ----------
/** Everything a structure wants around it: [{ what, there }]. */
export function wantsOf(g, f) {
  const near = g.around(f, AROUND);
  return MEGA[f.type].wants.map(({ what, n, types }) => ({ what, there: near.filter(o => types.includes(o.type)).length >= n }));
}
/** How strong its ability is where it stands: 0 while it is built, then 0.5 or 1. */
export const strengthOf = (g, f) => f.stage !== undefined ? 0 : wantsOf(g, f).every(w => w.there) ? 1 : HALF;
/** The same as it counts for the kingdom: of several of a kind only the strongest works. */
export function powerOf(g, f) {
  const own = strengthOf(g, f), all = g.allOf(f.type), at = all.indexOf(f);
  return own && all.every((o, i) => { const other = o === f ? 0 : strengthOf(g, o); return other < own || other === own && i > at; }) ? own : 0;
}
const best = (g, type) => Math.max(0, ...g.allOf(type).map(f => strengthOf(g, f)));
/** What the bells of a cathedral leave of the noise at homes: 1 without one. */
export const noiseLeft = g => 1 - DROWNED * best(g, 'Cathedral');
/** Where people never feel crowded: land -> how much of it, 0.5 or 1. */
export const calmOf = g => new Map(g.allOf('GreatTreehouse').map(f => [g.landOf(f), strengthOf(g, f)]));

/** What the Storm Queen brings to a feast that begins today: null without her palace, else { power, days, love }: days a festival lasts longer, love: what games and a ball bring, times this. */
export function queenComes(g) {
  const power = best(g, 'StormPalace');
  return power ? { power, days: QUEEN.days * power, love: 1 + QUEEN.love * power } : null;
}
/** The days of a festival that are only hers, at its end: they bring love and no money, and people rest meanwhile as they would without her. So she makes festivals longer but neither rarer nor more frequent, and no richer. */
export const queensDays = festival => festival?.queen && !festival.games && !festival.ball ? QUEEN.days * festival.queen : 0;
/** What games and a ball bring more with her, a share. */
export const queensLove = power => QUEEN.love * power;
/** Where she can be seen today: at the feast she came to, else at her palace. null, or the figure. */
export function queenAt(g) {
  const f = g.festival, done = type => g.allOf(type).filter(o => o.stage === undefined), first = list => list.reduce((a, b) => !a || b.level > a.level ? b : a, null);
  return f?.queen && first(done(f.games ? 'Colosseum' : f.ball ? 'IcePalace' : 'Plaza')) || first(done('StormPalace'));
}
/** Whether a save can say that she came to a feast: only as a friend, and a festival brings no money in the days that are hers. */
export const goodGuest = (festival, today, friend) => festival?.queen === undefined
  || friend && (festival.queen === 1 || festival.queen === HALF) && festival.until <= today + GAMES.days && (!queensDays(festival) || festival.until - queensDays(festival) > today || festival.income === 0);

/** What keeps the kingdom from another feast. */
export const busyWith = ({ games, ball, feast }) => feast ? 'Your people are feasting today.' : games ? 'The games are on.' : ball ? 'The winter ball is on.' : 'The festival is in full swing.';
/** The games of the Colosseum: null without one, else as festivalOffer() in game/guests.js. Once a season; they need no rest after a festival, and cost no more or less when it works at half strength. */
export function gamesOffer(g) {
  const power = best(g, 'Colosseum');
  if (!power) return null;
  const cost = Math.max(150, Math.round(g.moneyProduction / g.extras.income * GAMES.price / 5) * 5), queen = queenComes(g);
  const reason = g.festival ? busyWith(g.festival) : g.gamesDay > g.day - g.seasonDay ? 'The next games can begin next season.'
    : g.money < cost ? tx`You need $${Math.ceil(cost - g.money)} more.` : '';
  return { cost, days: GAMES.days, love: Math.round(Math.max(8, g.population * GAMES.love) * power * (queen?.love ?? 1)), income: GAMES.income * power, ...(queen && { queen: queen.power }), reason };
}

const isThisWinter = g => g.season.id === 'winter' && g.ball?.day > g.day - g.seasonDay;
/** The winter ball of an ice palace: null without one, else as gamesOffer(), with power: how much of the cold it keeps away until spring. Once a winter, by the calendar of home. */
export function ballOffer(g) {
  const power = best(g, 'IcePalace');
  if (!power) return null;
  const cost = Math.max(150, Math.round(g.moneyProduction / g.extras.income * BALL.price / 5) * 5), queen = queenComes(g);
  const reason = g.festival ? busyWith(g.festival) : g.season.id !== 'winter' ? 'The ball can begin in winter.' : isThisWinter(g) ? 'The next ball can begin next winter.'
    : g.money < cost ? tx`You need $${Math.ceil(cost - g.money)} more.` : '';
  return { cost, days: BALL.days, love: Math.round(Math.max(8, g.population * BALL.love) * power * (queen?.love ?? 1)), income: 0, power, ...(queen && { queen: queen.power }), reason };
}
/** How much of the cold the ball of this winter keeps away from every home, 0 to 1. It lasts until spring, also when the palace is gone by then. */
export const ballWarmth = g => isThisWinter(g) ? g.ball.power : 0;
/** Whether what a save says about the last ball can be true: it began on a winter's day, and winter is the end of the year, as long as that winter was. winterOf: the days of the winter of a year. */
export const goodBall = (ball, today, yearDays, winterOf) => Boolean(ball) && Number.isInteger(ball.day) && ball.day > 0 && ball.day <= today && (ball.day - 1) % yearDays >= yearDays - winterOf(Math.floor((ball.day - 1) / yearDays) + 1) && (ball.power === 1 || ball.power === HALF);

// ---------- how it is built ----------
/** Units a day of a good that deals and homes leave. */
const afterHomes = ({ made, flows, comforts }) => good => Math.max(0, (made[good] ?? 0) + (flows.in[good] ?? 0) - (flows.out[good] ?? 0) - comforts.reduce((n, c) => n + (c.goods[good] ?? 0), 0));
/** The same without what sites take already: what a new stage would find. */
export const goodsLeft = g => { const { sites } = g, after = afterHomes(g); return good => after(good) - sites.reduce((n, s) => s.works ? n + (s.goods[good] ?? 0) : n, 0); };
/** The building sites and what they get tonight: [{ figure, goods, short: { good: units there are }, works }]. Deals and homes come first, then the sites in the order they were begun. One that lacks something takes nothing. */
export function sitesOf(g) {
  const open = g.figures.filter(f => f.stage !== undefined && f.days < STAGE_DAYS);
  if (!open.length) return [];
  const left = {}, after = afterHomes(g), there = good => left[good] ??= after(good);
  return open.map(figure => {
    const { goods } = MEGA[figure.type], short = Object.fromEntries(Object.entries(goods).filter(([good, n]) => there(good) < n).map(([good]) => [good, there(good)])), works = !Object.keys(short).length;
    if (works) for (const good in goods) left[good] -= goods[good];
    return { figure, goods, short, works };
  });
}
/** Units a day of a good that the sites still lack: rivals offer them. */
export const lackOf = (g, good) => g.sites.reduce((n, s) => good in s.short ? n + s.goods[good] - s.short[good] : n, 0);
/** One night on the sites, as they stood in the evening. say: adds a line to the news of the morning. */
export function buildOn(g, sites, say) {
  for (const { figure: f, works, short } of sites) {
    if (!g.figures.includes(f)) continue; // the island was lost in the night
    const { name: land } = g.landOf(f), tell = (text, tone, weight) => say('mega', `${tr(MEGA[f.type].label ?? f.type)}: ${tr(text)}`, tone, weight, { land });
    if (!works) {
      if (!f.paused) tell(tx`building waits for ${Object.keys(short).map(good => good.toLowerCase()).join(', ')}.`, 'bad', 2);
      f.paused = true;
      continue;
    }
    if (f.paused) { delete f.paused; if (f.days + 1 < STAGE_DAYS) tell('building goes on.', 'good', 2); }
    if (++f.days < STAGE_DAYS) continue;
    tell(STAGES[f.stage].done, 'good', 3);
    if (f.stage === STAGES.length - 1) { delete f.stage; delete f.days; }
  }
}
/** Whether what a save says about the building of a figure can be true. A stage lasts until it is paid for the next one, so only the last one is never found complete. Prices may go up later but not down, or old saves could not be read. */
export function goodSite({ stage, days, paused, paid, grown }, { stages, cost }) {
  const whole = (n, most) => Number.isInteger(n) && n >= 0 && n <= most;
  if (!stages) return stage === undefined && days === undefined && paused === undefined;
  const built = stage === undefined ? days === undefined && paused === undefined : whole(stage, stages - 1) && whole(days, STAGE_DAYS) && !(stage === stages - 1 && days === STAGE_DAYS) && (paused === undefined || paused === true && days < STAGE_DAYS);
  return built && grown === undefined && whole(paid, cost[0] * ((stage ?? stages - 1) + 1));
}
