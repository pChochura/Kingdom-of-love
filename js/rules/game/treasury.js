// A part of the player's kingdom, see game.js: royal wishes, taxes, the bank and the royal project.
import { tx } from '../../language/lang.js';
import { lendsOf, loanOf, mostOf, payoffOf, sumsOf } from '../bank.js';
import { cash } from './shared.js';
import { Wishes } from './wishes.js';
import { labelOf } from '../kingdom.js';
import { choose as chooseRoyal, describeReign, give, grant, isGranted, leastOwned, miss, night, nightsLeft, openYear } from '../reign.js';
import { billOf, closeYear, projectOf, startTax } from '../tax.js';

export class Treasury extends Wishes {
  // ---- royal wishes and keepsakes
  /** The royal wishes of this year: null before the first win, else { year, left: nights, next: the day new ones come, offer: [{ id, name, text, gift, reason }], wish: null | { ..., state: 'open' | 'granted' | 'missed', have, target, unit, fresh }, waits, granted }. */
  get royal() { return this.won && this.reign.year ? this.batch(() => describeReign(this)) : null; }
  /** Chooses one of the three wishes, or with null none; on the same day a choice can still be taken back that way. */
  /** Takes in the keepsake for a full page of stamps, see town.js. Returns its type. */
  takeStampGift() { const type = leastOwned(this.reign); this.reign = give(this.reign, type); this.settle(); return type; }
  chooseRoyal(id) {
    const { wish } = this.reign;
    if (!this.royal || this.over) return false;
    if (id === null) {
      if (wish && !(wish.state === 'open' && wish.day === this.day)) return false;
      this.reign = { ...this.reign, wish: null, declined: !wish };
    } else {
      const next = chooseRoyal(this, id);
      if (!next) return false;
      this.reign = next;
    }
    this.settle();
    return true;
  }
  /** How many keepsakes of a type wait to be placed. Whatever does not stand on the map does. */
  waiting(type) { return Math.max(0, (this.reign.keepsakes[type] ?? 0) - this.count(type)); }
  _openYear() { if (this.won && !this.over && this.reign.year !== this.year && this.reign.wish?.state !== 'open') this.reign = this.batch(() => openYear(this)); }
  _grantRoyal(over) {
    if (this.over || !isGranted(this, over)) return;
    const { name, gift } = this.royal.wish;
    this.reign = grant(this.reign);
    this.emit({ kind: 'keepsake', gift, text: tx`The royal wish “${name}” is granted. Your keepsake waits in the build menu: ${labelOf(gift)}.` });
  }
  /** What the night did for the royal wish, and the end of the year. Nothing is lost when it was not granted. */
  _royalNight(eve, say) {
    const over = this.year !== this.reign.year;
    this.reign = night(this, eve);
    this._grantRoyal(over);
    if (over) this.reign = miss(this.reign);
    if (eve.open && this.reign.wish?.state === 'missed') say('royal', over ? 'The royal wish was not granted this year. That is all right.' : 'The royal wish can no longer be granted this year. That is all right.', 'plain', 1);
    this._openYear();
    if (this.yearDay === 1) say('royal', 'A new year: three royal wishes to choose from.', 'plain', 1);
  }

  // ---- taxes and the royal project, see tax.js
  /** Money that was earned: it counts for the taxes. What is only given back does not. */
  earn(n) { this.money += n; if (this.tax && n) this.tax = { ...this.tax, earned: this.tax.earned + n }; }
  /**
   * The taxes as the player sees them: null before the wedding, else { due: the day of the next bill, income: a day on average, bill: what it will be if every day of the rest of the year earns as today, soon: in winter,
   * last: the bill before, see tax.js, back: nights until money that is below zero is back at zero, null when it does not come back }.
   */
  get taxes() {
    const { tax } = this;
    if (!tax || this.over) return null;
    const left = nightsLeft(this), due = this.day + left, days = due - tax.since, earned = tax.earned + left * this.moneyProduction;
    return { due, income: earned / days, bill: billOf(earned, days), soon: this.season.id === 'winter', last: tax.last, back: this.money >= 0 ? 0 : this.moneyProduction > 0 ? Math.ceil(-this.money / this.moneyProduction) : null };
  }
  /** On the first morning of a year the bill is paid, whatever is there: only this takes money below zero. The counting begins the night after the wedding. */
  _payTaxes(say) {
    if (this.over) return;
    if (this.tax && this.yearDay === 1) {
      this.tax = closeYear(this.tax, this.day);
      const { bill } = this.tax.last;
      this.money -= bill;
      if (bill) say('tax', this.money < 0 ? tx`Taxes for the past year: ${cash(bill)}. Building waits until the treasury has recovered.` : tx`Taxes for the past year: ${cash(bill)}.`, 'plain', 4);
    } else if (!this.tax && this.openSea()) {
      this.tax = startTax(this.day);
      say('tax', 'So rich a kingdom pays taxes every New Year. “Your kingdom” shows how much.', 'plain', 3);
    }
  }
  // ---- the bank, see bank.js
  get bank() { return this.once('bank', () => this.figures.reduce((best, f) => f.type === 'Bank' && !(best?.level >= f.level) ? f : best, null)); }
  /** What a night brings after the bank has had its share. While money is below zero it takes nothing. */
  get comingIn() { return this.moneyProduction - (this.loan && this.money >= 0 ? Math.min(this.loan.night, this.loan.owed) : 0); }
  /** What the bank would lend now: null without one, else { days, nights, rate, most, sums: see sumsOf, reason }. What a festival adds for a few days does not count. */
  get loanOffer() {
    const { bank } = this;
    if (!bank || this.over) return null;
    const most = mostOf(bank, this.moneyProduction / this.extras.income), sums = sumsOf(bank, most);
    return { ...lendsOf(bank), most, sums, reason: this.loan ? 'Pay back the loan you have first.' : sums.length ? '' : 'Your kingdom earns too little for a loan.' };
  }
  /** The loan as the player sees it: null, or { owed, night, nights: how many are left, payoff: what it takes to be rid of it now, saves: the interest that saves, reason }. */
  get debt() {
    const { loan } = this;
    if (!loan) return null;
    const payoff = payoffOf(loan);
    return { owed: loan.owed, night: Math.min(loan.night, loan.owed), nights: Math.ceil(loan.owed / loan.night), payoff, saves: loan.owed - payoff, reason: this.money < payoff ? tx`You need ${cash(Math.ceil(payoff - this.money))} more.` : '' };
  }
  /** Money that is lent is not earned: no taxes on it. */
  borrow(sum) {
    const offer = this.loanOffer;
    if (!offer || offer.reason || !offer.sums.some(s => s.sum === sum)) return false;
    return this._step([], () => { this.loan = loanOf(this.bank, sum); this.money += sum; this.settle(); return true; }, () => tx`Borrowed ${cash(sum)}`);
  }
  payOff() {
    const { debt } = this;
    if (!debt || debt.reason) return false;
    return this._step([], () => { this.money -= debt.payoff; this.loan = null; this.settle(); return true; }, () => tx`Paid back ${cash(debt.payoff)}`);
  }
  /** The bank takes only what is there; then the loan runs a night longer. */
  _payLoan(say) {
    const { loan } = this;
    if (!loan || this.over) return;
    const pay = Math.min(loan.night, loan.owed, Math.max(0, Math.floor(this.money))), owed = loan.owed - pay;
    this.money -= pay; this.loan = owed ? { ...loan, owed } : null;
    if (!owed) say('loan', 'The loan is paid back.', 'good', 2, { money: -pay });
    else if (pay) say('loan', 'Paid back to the bank', 'plain', 1, { money: -pay });
  }
  /** The bank has to stay while a loan runs. */
  destroyInfo(f) { return f.type === 'Bank' && this.loan && this.count('Bank') === 1 ? null : super.destroyInfo(f); }

  /** What may be built in the name of the couple this year: null until a year of taxes is over, else { type, cost, done: it was paid for this year, next: the day of the next one, reason }. */
  get royalProject() {
    const { tax } = this;
    if (!tax?.last || this.over) return null;
    const { type, cost } = projectOf(tax.last, this.reign.keepsakes);
    return { type, cost, done: tax.project === this.year, next: this.day + nightsLeft(this), reason: this.money < 0 ? 'It waits until the treasury has recovered.' : this.money < cost ? tx`You need ${cash(Math.ceil(cost - this.money))} more.` : '' };
  }
  payRoyalProject() {
    const p = this.royalProject;
    if (!p || p.done || p.reason) return false;
    this.money -= p.cost; this.tax = { ...this.tax, project: this.year }; this.reign = give(this.reign, p.type);
    this.emit({ kind: 'keepsake', gift: p.type, text: tx`The royal project is finished: ${labelOf(p.type)}. It waits in the build menu.` });
    this.settle();
    return true;
  }
}
