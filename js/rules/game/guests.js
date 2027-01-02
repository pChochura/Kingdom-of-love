// A part of the player's kingdom, see game.js: visitors, festivals, games, the winter ball and the Great Wedding.
import { tr, tx } from '../../language/lang.js';
import { MOST_ABROAD, SPICED, cash, cheerOf, missing, pick } from './shared.js';
import { Treasury } from './treasury.js';
import { VISITORS } from './visitors.js';
import { FOREIGN, LANDS, RANKS, WEDDING, signed } from '../kingdom.js';
import { TILES } from '../land/lands.js';
import { ballOffer, busyWith, gamesOffer, queenComes, queensDays } from '../mega.js';
import { hear } from '../reign.js';

const VISIT_DAYS = 4;

// What goods from abroad do: every unit of spices a day makes festivals that much stronger, every unit of iron upgrades that much cheaper. Beyond MOST_ABROAD units nothing is added.
const PLAYED = 0.05; // the same for every instrument made at home

const FESTIVAL = { days: [4, 4, 6, 6], love: [0.08, 0.1, 0.12, 0.16], income: [0.1, 0.15, 0.2, 0.25], price: [3, 3, 3, 2], rest: 5 }; // love: for every inhabitant, price: in days of income

export class Guests extends Treasury {
  // ---- visitors
  /** Who is waiting for an answer: null or { id, name, text, until, choices: [{ id, label, text, ok, reason }] }. */
  get visitor() {
    const v = this.guest, who = v && VISITORS.find(w => w.id === v.id);
    if (!who) return null;
    const choices = who.choices.map(c => {
      const cost = Math.round((c.cost ?? 0) * v.n), money = Math.round((c.money ?? 0) * v.n);
      const effects = [cost && tx`Costs ${cash(cost)}.`, money && tx`Brings ${cash(money)}.`, c.love && tx`${signed(c.love)}% love.`, tr(c.says?.(v))].filter(Boolean).join(' ');
      const reason = c.needs?.(this) || (cost > 0 && this.money < cost ? tx`You need ${cash(Math.ceil(cost - this.money))} more.` : '');
      return { id: c.id, label: c.label(v), text: effects || 'Nothing happens.', ok: !reason, reason };
    });
    return { id: v.id, name: who.name, text: who.text(v), until: v.until, choices };
  }
  answerVisitor(choiceId) {
    const v = this.guest, seen = this.visitor?.choices.find(c => c.id === choiceId);
    if (!seen?.ok) return false;
    const c = VISITORS.find(w => w.id === v.id).choices.find(c => c.id === choiceId);
    this.earn(Math.round((c.money ?? 0) * v.n)); this.money -= Math.round((c.cost ?? 0) * v.n); this.addLove(c.love ?? 0);
    if (c.boost) { const { days, ...b } = c.boost(v); this.boosts.push({ from: v.id, until: this.day + days, ...b }); }
    const text = c.act?.(this, v);
    if (typeof text === 'string') this.emit({ kind: 'left', visitor: v.id, text });
    this._guestLeaves(); this.settle();
    return true;
  }
  _guestLeaves() { this.lastGuest = this.guest.id; this.guest = null; this.nextVisitDay = this.day + 5 + Math.floor(this.random() * 5); }
  _newGuest() {
    const who = pick(this, VISITORS.filter(v => v.id !== this.lastGuest && (!v.when || v.when(this))));
    this.guest = { id: who.id, until: this.day + VISIT_DAYS, n: Math.max(30, this.moneyProduction) };
    if (who.id === 'merchant') this.guest.good = pick(this, missing(this));
  }
  plantSaplings(n) {
    for (; n > 0; n--) {
      const free = LANDS.filter(l => this.lands.includes(l.name)).flatMap(l => TILES.get(l)).filter(([x, y]) => !this.figureAt(x, y) && this.canPlace(x, y, 'Conifer'));
      if (!free.length) return;
      const [x, y] = pick(this, free), f = { type: 'Conifer', x, y, level: 1, grown: true };
      f.life = this.maxLife(f); this.figures.push(f);
    }
  }

  // ---- festivals
  /** What a festival would cost and bring: { cost, days, love, income, spiced, played, reason }, and with the Storm Queen queen: her power, see queenComes(). love: per day, income: share on top, spiced and played: how much stronger spices and instruments make it, a share. */
  festivalOffer() {
    const level = Math.max(0, ...this.figures.filter(f => f.type === 'Plaza').map(f => f.level)), i = Math.max(0, level - 1);
    const cost = Math.max(150, Math.round(this.moneyProduction / this.extras.income * FESTIVAL.price[i] / 5) * 5);
    const reason = !level ? 'You need a plaza.' : this.festival ? busyWith(this.festival) : this.day < this.nextFestivalDay ? tx`People need a rest until day ${this.nextFestivalDay}.`
      : this.money < cost ? tx`You need $${Math.ceil(cost - this.money)} more.` : '';
    const spiced = SPICED * Math.min(MOST_ABROAD, this.flows.in.Spices ?? 0), played = PLAYED * Math.min(MOST_ABROAD, this.count('InstrumentMaker') ? this.made.Instruments ?? 0 : 0), more = 1 + spiced + played, queen = this.batch(() => queenComes(this));
    return { cost, days: FESTIVAL.days[i] + (queen?.days ?? 0), love: Math.round(Math.max(4, Math.round(this.population * FESTIVAL.love[i])) * more), income: Math.round(FESTIVAL.income[i] * more * 1000) / 1000, spiced, played, ...(queen && { queen: queen.power }), reason };
  }
  holdFestival() {
    const { cost, days, love, income, queen, reason } = this.festivalOffer();
    if (reason) return false;
    this.money -= cost; this.festival = { until: this.day + days, love, income, ...(queen && { queen }) }; this.nextFestivalDay = this.day + days - queensDays(this.festival) + FESTIVAL.rest;
    this.reign = hear(this.reign, 'festival');
    this.settle();
    return true;
  }
  /** The games of a Colosseum, a larger festival once a season: null without one, else as festivalOffer(). */
  get games() { return this.batch(() => gamesOffer(this)); }
  holdGames() {
    const { games } = this;
    if (!games || games.reason) return false;
    this.money -= games.cost; this.festival = { until: this.day + games.days, love: games.love, income: games.income, games: true, ...(games.queen && { queen: games.queen }) }; this.gamesDay = this.day;
    this.settle();
    return true;
  }
  /** The winter ball of an ice palace: null without one, else as festivalOffer(), see mega.js. */
  get winterBall() { return this.batch(() => ballOffer(this)); }
  holdBall() {
    const { winterBall: o } = this;
    if (!o || o.reason) return false;
    this.money -= o.cost; this.festival = { until: this.day + o.days, love: o.love, income: 0, ball: true, ...(o.queen && { queen: o.queen }) }; this.ball = { day: this.day, power: o.power };
    this.settle();
    return true;
  }

  /**
   * The Great Wedding, which the last rank asks for: null before the Isles of Love, else { days, goal, today, missing: [text] } and, until it is over,
   * { guests, price, love, comforts }: who comes in the coming night, what their feast costs, how much love they use up, and what everybody wants and has with them there.
   * days: how many nights counted. today: whether the coming one will. On the others nobody comes and nothing is paid. Whoever has the last rank has had the wedding.
   */
  get wedding() {
    const { goal } = WEDDING, last = RANKS.findIndex(r => r.wedding);
    if (this.rank < last - 1) return null;
    if (this.rank >= last || this.weddingDays >= goal) return { days: goal, goal, today: false, missing: [] };
    return this.once('wedding', () => {
      const { guests, price } = this.partyOf(this.weddingDays + 1), love = guests * this.drainEach, comforts = this.comfortsFor(this.mouths + guests);
      // The people want their bars full; guests are happy with anything.
      const missing = this.comforts.filter(c => c.share < 1).map(c => tx`${c.name}: ${Math.floor(c.share * 100 + 1e-9)}% of what your people want`);
      for (const c of comforts) if (c.supplied < 1) missing.push(tx`${c.name}: ${c.have} of ${c.need} a day`);
      for (const good in FOREIGN) { const n = this.flows.in[good] ?? 0; if (n < WEDDING[good]) missing.push(tx`${good}: ${n} of ${WEDDING[good]} a day`); }
      const short = price - this.money - Math.min(0, this.moneyProduction), fall = love - this.loveProduction - cheerOf(this.plannedChores());
      if (short > 0) missing.push(tx`${cash(Math.ceil(short))} more for the feast`);
      if (fall > 0) missing.push(tx`${Math.ceil(fall * 10) / 10}% more love a day`);
      return { days: this.weddingDays, goal, today: !missing.length, missing, guests, price, love, comforts };
    });
  }
  /** Who would come to the wedding on its night number n, and what the feast would cost: a poor kingdom pays by its income, without festivals. A rival's town that joined celebrates too. */
  partyOf(n) {
    const day = Math.max(10, this.moneyProduction / this.extras.income);
    return { guests: Math.round(WEDDING.guests * this.population * n), price: Math.round(Math.min(WEDDING.feast * this.population, WEDDING.income * day) * n) };
  }
}
