// The rescue days among the Towns of the Day: a small town that already stands, and a problem somebody has to find. Pure rules, no interface: see pages/daily.js.
// Which rescue belongs to which date stands in rescues.js, which sim/rescues.mjs writes.
import { Town, DAYS } from './daily.js';
import { TYPES } from '../kingdom.js';
import { FAIR } from '../weather.js';

/** So many mornings in a row everything has to be right. */
export const HOLD = 2;

// The towns, seen from above around the monument M. A letter is a figure and the number its level: see KINDS. They are turned and mirrored, so one plan is eight towns.
const KINDS = { M: 'Monument', H: 'House', S: 'Sawmill', T: 'Tree', C: 'Conifer', W: 'Wheat', I: 'Mill', L: 'Well', R: 'Road' };
/**
 * letter: what the people see, never why. cause: told when it is over. aim: what has to get better, see MEASURES; people and whatever `keep` names must not get worse meanwhile.
 * life: how much of it plants have left; without it they are in full bloom.
 */
export const RESCUES = {
  sleep: {
    name: 'Nobody can sleep', letter: 'Our people are tired and cross, and love fades every night. The houses are fine and there is work for all. What are we doing wrong?',
    cause: 'The sawmills stood beside the houses. Noise costs love, more of it the higher the house. Distance helps, and a tree or pond beside a house makes up for it.',
    aim: 'love', keep: ['income'], money: 90, love: 55,
    plans: [
      `.  .  T2 .  T2 .  .
       .  H2 S2 H2 .  .  .
       .  T2 H2 R  H1 T2 .
       .  .  R  M  R  .  .
       .  T2 H1 R  H2 T2 .
       .  .  .  H1 S1 T1 .
       .  .  T2 .  T2 .  .`,
      `.  .  T2 T2 .  .  .
       .  T1 S1 H3 .  .  .
       .  T2 H2 S1 H2 T2 .
       .  .  R  M  R  .  .
       .  .  H2 S1 H2 T2 .
       .  T2 T2 T1 .  .  .
       .  .  .  .  .  .  .`,
      `.  T2 .  T1 T1 T2 .
       .  .  H2 S2 H2 .  .
       .  .  H1 R  H2 .  .
       .  T2 .  M  .  T2 .
       .  .  H1 R  H2 .  .
       .  .  T1 S1 T1 .  .
       .  T2 .  .  .  T2 .`,
    ],
  },
  garden: {
    name: 'The garden is dying', letter: 'Our gardens made this a lovely place. Now the leaves turn brown, one tree after the other, and love goes with them. Please hurry!',
    cause: 'The only well stood where nothing grew, and dry plants age. A well keeps everything around it green, and so does a pond, a canal from the sea or a nursery.',
    aim: 'plants', keep: ['love'], money: 60, love: 55, life: [0.6, 1.2],
    plans: [
      `.  .  .  .  .  .  L
       .  T3 .  H2 .  T2 .
       .  .  T2 R  H2 .  .
       .  H2 R  M  T3 .  .
       .  T3 .  R  H1 T2 .
       .  .  T2 H2 .  .  .
       .  T2 .  .  .  T2 .`,
      `.  T2 .  .  .  C2 .
       .  H2 .  T3 H2 .  .
       .  .  .  R  .  T2 .
       .  T2 H1 M  H2 T3 .
       .  .  .  R  H1 .  .
       .  C2 H2 R  .  H2 .
       L  .  .  T2 .  T2 .`,
      `L  .  T2 .  T2 .  .
       .  H2 .  .  .  H2 .
       .  .  C2 R  C2 .  .
       .  .  .  M  .  T2 .
       .  T3 H3 R  H2 T3 .
       .  .  .  T2 .  .  .
       .  T2 .  .  .  .  .`,
    ],
  },
  trade: {
    name: 'Everyone works, nobody earns', letter: 'We all go to work in the morning, and in the evening the purse is as empty as before. So we built one more sawmill. It did not help.',
    cause: 'Too many sawmills shared too few trees. A new one only takes wood from the others: more trees, better trees or a place beside other trees bring more.',
    aim: 'wood', keep: ['love'], money: 60, love: 50,
    plans: [
      `.  .  .  .  .  .  .
       .  S1 T1 S1 .  .  .
       .  .  S1 R  H2 T2 .
       .  .  R  M  R  T2 .
       .  T2 H2 R  H2 .  .
       .  .  .  H1 T2 .  .
       .  .  .  .  .  .  .`,
      `.  .  .  .  .  .  .
       .  .  H2 R  H2 T2 .
       .  T2 H2 R  .  .  .
       .  .  .  M  S1 .  .
       .  .  .  R  T1 S2 .
       .  T2 H2 R  S1 .  .
       .  .  .  .  .  .  .`,
      `.  .  T2 .  T2 .  .
       .  H2 .  R  .  H2 .
       .  T2 .  R  H2 T2 .
       .  .  S1 M  .  T2 .
       .  .  T1 S1 .  .  .
       .  .  S1 .  H1 T2 .
       .  .  .  .  .  .  .`,
    ],
  },
};

/** What a rescue can ask for. of(game): how it stands now. */
export const MEASURES = {
  love: { of: g => Math.round(g.loveTonight * 10) / 10 },
  income: { of: g => Math.round(g.moneyProduction) },
  wood: { of: g => Math.round(g.figures.reduce((n, f) => f.type === 'Sawmill' ? n + g.production(f).money : n, 0) * g.incomeFactor) }, // what the sawmills earn
  people: { of: g => g.population },
  // Rain helps for a day only, so it does not count.
  plants: { of: g => { const { passing } = g; g.passing = FAIR; try { return g.figures.filter(f => TYPES[f.type].maxLife && !TYPES[f.type].perennial && g.watered(f)).length; } finally { g.passing = passing; } } },
};

/** The figures of a plan. turn: 0 to 7, a quarter turn each and mirrored from 4 on. */
function figuresOf({ plans, life }, plan, turn) {
  const rows = plans[plan].trim().split('\n').map(r => r.trim().split(/\s+/)), out = [], half = (rows.length - 1) / 2;
  let n = 0;
  rows.forEach((row, j) => row.forEach((c, i) => {
    if (c === '.') return;
    let x = i - half, y = j - half;
    if (turn > 3) x = -x;
    for (let k = turn % 4; k > 0; k--) [x, y] = [-y, x];
    const type = KINDS[c[0]], f = { type, x: 7 + x, y: 7 + y, level: Number(c[1] ?? 1) }, most = TYPES[type].maxLife?.(f);
    if (most) f.life = life ? Math.round((life[0] + (life[1] - life[0]) * (n++ * 0.382 % 1)) * 10) / 10 : most;
    out.push(f);
  }));
  return out.sort((a, b) => (b.type === 'Monument') - (a.type === 'Monument'));
}

/** t: { rescue, plan, turn, season, map, seed, aims: { love: 2, people: 14, … }, fast }, see rescues.js. The first of the aims is the problem. fast: the most days for three hearts. */
export class Rescue extends Town {
  constructor(t, saved) {
    super(t, saved);
    const held = saved?.held ?? 0;
    if (!Number.isInteger(held) || held < 0 || held > HOLD) throw new Error('Unreadable save');
    this.held = held; // mornings in a row on which everything was right
  }
  get plan() { const { money, love } = RESCUES[this.town.rescue]; return { money, love }; }
  furnish() { const r = RESCUES[this.town.rescue]; this.love = r.love; this.figures = figuresOf(r, this.town.plan, this.town.turn); }
  /** [{ of, have, least, ok }], the problem first. */
  get aims() { return this.batch(() => Object.entries(this.town.aims).map(([of, least]) => { const have = MEASURES[of].of(this); return { of, have, least, ok: have >= least }; })); }
  get solved() { return !this.over && this.held >= HOLD; }
  get finished() { return this.solved || super.finished; }
  /** Nobody names a need before it is over: that would give the answer away. See feelings.js. */
  get quiet() { return !this.finished; }
  /** value: days that were left, so that more is better, as in every other town. */
  get standing() {
    const used = this.day - this.first;
    return { value: this.solved ? DAYS - used : 0, days: used, love: Math.floor(this.love), warm: true, hearts: !this.solved ? 1 : used > this.town.fast ? 2 : 3 };
  }
  nextDay() {
    if (this.finished) return super.nextDay();
    const night = super.nextDay();
    this.held = !this.over && this.aims.every(a => a.ok) ? this.held + 1 : 0;
    return night;
  }
  toJSON() { return { ...super.toJSON(), held: this.held }; }
}
/** The town of a date as the player plays it. t: from townOn(). saved: as in Town. */
export const openTown = (t, saved) => t.rescue ? new Rescue(t, saved) : new Town(t, saved);
