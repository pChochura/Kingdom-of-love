// The Goods page, the Trade page of another kingdom, the page where a proposal is put together, and how far the Great Wedding is.
import { COMFORTS, FOREIGN } from './kingdom.js';
import { RIVALS } from './rivals.js';
import { tx, tr } from './lang.js';
import { h, icon, button, iconButton, setText, clamp, num, cash, days } from './dom.js';

// ---------- what matters to whom ----------
const groupOf = good => COMFORTS.find(c => c.goods.includes(good))?.id;
/** Units a day the player's people would still like of it: what its group lacks, or a first load of spices or iron. */
export function wanted(game, good) {
  if (FOREIGN[good]) return game.stock.find(s => s.good === good)?.got ? 0 : 1;
  const group = game.comforts.find(c => c.id === groupOf(good));
  return group ? Math.max(0, Math.ceil(group.need - group.have - 1e-9)) : 0;
}
/** The goods worth a look with this kingdom. side: what the player would do with it, 'out' (give) or 'in' (get). match: one side has what the other lacks. */
export function marketRows(game, id) {
  return game.rivals.market(id).map(m => {
    const want = wanted(game, m.good), give = m.mine.spare > 0, get = m.theirs.spare > 0;
    const side = give && get ? (!m.needs && want ? 'in' : 'out') : give ? 'out' : get ? 'in' : null;
    return { ...m, want, side, match: side === 'out' ? m.needs > 0 : side === 'in' && want > 0 };
  }).filter(m => m.side || m.rests > 0);
}
const most = (list, worth) => list.reduce((best, m) => !best || worth(m) > worth(best) ? m : best, null);
const load = (m, side) => m && { good: m.good, n: clamp(side === 'out' ? m.needs : m.want, 1, Math.max(1, m[side === 'out' ? 'mine' : 'theirs'].spare)) };
/** What a new proposal starts with. side 'swap': what they need most for what the player's people need most. */
export function firstOffer(game, id, good, side) {
  const rows = marketRows(game, id), free = rows.filter(m => !m.rests), deal = { out: null, in: null, days: 10 };
  if (side !== 'swap') deal[side] = load(rows.find(m => m.good === good), side) ?? null;
  else {
    const out = most(free.filter(m => m.mine.spare > 0), m => Math.min(m.needs, m.mine.spare));
    deal.out = load(out, 'out');
    deal.in = load(most(free.filter(m => m.theirs.spare > 0 && m !== out), m => Math.min(m.want, m.theirs.spare)), 'in');
  }
  return deal;
}
export const canSwap = rows => rows.some(m => !m.rests && m.mine.spare > 0 && rows.some(o => o !== m && !o.rests && o.theirs.spare > 0));
/** How far the money can go: from about twice what the goods are worth, one way or both in a swap, in round steps. */
export function moneyRange(all, id, offer) {
  const alone = side => offer[side] ? Math.abs(all.fairMoney(id, { ...offer, out: null, in: null, [side]: offer[side], money: 0 })) : 0;
  const top = Math.max(10, 2 * alone('out'), 2 * alone('in'), Math.abs(all.fairMoney(id, { ...offer, money: 0 })));
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(s => top / s <= 40) ?? 1000, end = Math.ceil(top / step) * step;
  return { step, lo: offer.in ? -end : 0, hi: offer.out ? end : 0 };
}
const chanceWord = p => (p >= 0.9 ? 'Almost certain' : p >= 0.7 ? 'Very likely' : p >= 0.55 ? 'Likely' : p >= 0.45 ? 'Could go either way' : p >= 0.25 ? 'Risky' : 'Almost hopeless');
const sameSide = (a, b) => a?.good === b?.good && a?.n === b?.n;
export const sameOffer = (a, b) => sameSide(a.out, b.out) && sameSide(a.in, b.in) && a.money === b.money && a.days === b.days;

// ---------- small parts ----------
const amountOf = g => `${num(g.n)}\u00a0×\u00a0${tr(g.good.toLowerCase())}`;
const bar = (cls, label) => {
  const fill = h('i'), el = h('div', { class: `meter ${cls}`, role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100 }, fill);
  const set = (share, words) => { const p = Math.round(clamp(share, 0, 1) * 100); fill.style.width = p + '%'; fill.hidden = !p; el.setAttribute('aria-valuenow', p); el.setAttribute('aria-valuetext', tr(words)); };
  return { el, set };
};
/** Both sides of a deal beside each other. */
const terms = o => {
  const side = (label, goods, money) => h('div', {}, h('span', {}, label), goods && h('b', {}, amountOf(goods)), money > 0 && h('b', { class: 'terms-money' }, icon('coin'), cash(money)), !goods && !(money > 0) && h('b', {}, 'nothing'));
  return h('div', { class: 'terms' }, side('You give', o.out, -o.money), side('You get', o.in, o.money));
};

export function createCommerce({ onRival, entry, why, orderButton }) {
  // ---------- goods ----------
  const goodsFact = game => {
    const low = most(game.comforts, c => -c.share);
    if (low) return low.share >= 1 ? 'Everyone has enough' : tx`${low.name} ${Math.floor(low.share * 100 + 1e-9)}%`;
    const spare = game.stock.filter(s => s.spare > 0).length;
    return spare ? tx`${spare} goods to spare` : 'Nothing to spare yet';
  };
  function comfort(c) {
    const lack = Math.max(0, c.need - c.have), meter = bar(c.share >= 1 ? 'meter-leaf' : 'meter-leaf low', c.name), words = tx`${num(Math.floor(c.have))} of ${num(Math.ceil(c.need))} a day`;
    const from = Object.entries(c.goods).filter(([, n]) => n > 0), all = COMFORTS.find(o => o.id === c.id).goods;
    meter.set(c.share, words);
    return h('li', { class: 'comfort' }, h('b', {}, c.name), h('span', { class: 'comfort-share' }, words), meter.el,
      h('p', {}, from.length > 0 && tx`Now: ${from.map(([good, n]) => amountOf({ good, n })).join(', ')}.`, ' ', lack > 0 ? tx`${num(Math.ceil(lack - 1e-9))} more would be enough: ${all.map(g => tr(g.toLowerCase())).join(', ')}.` : 'Everyone has enough.'));
  }
  function wedding(game) {
    const w = game.wedding;
    if (!w) return null;
    const meter = bar('meter-rose', 'The Great Wedding'), words = tx`${w.days} of ${w.goal} days`, done = w.days >= w.goal;
    meter.set(w.days / w.goal, words);
    return h('section', { class: 'wedding' }, icon('heart'), h('div', {}, h('h3', {}, 'The Great Wedding'), h('div', { class: 'wish-row' }, meter.el, h('span', {}, words)),
      done ? h('p', {}, 'Everything is ready for the feast.') : [h('p', {}, 'Each day with all food, comfort and luxury, and enough spices and iron, brings it closer. Other days only pause it.'),
        w.today ? h('p', { class: 'mark-line gain' }, icon('check'), h('b', {}, 'Today counts.'))
          : h('div', {}, h('p', {}, h('b', {}, 'Today does not count yet. Missing:')), h('ul', { class: 'missing' }, w.missing.map(m => h('li', {}, m))))]));
  }
  function goodsPage(game) {
    const rows = game.stock.filter(s => s.made || s.got || s.promised || s.used), none = Object.entries(FOREIGN).filter(([good]) => !game.stock.some(s => s.good === good && s.got));
    const parts = s => [s.made > 0 && tx`${num(s.made)} made`, s.got > 0 && tx`${num(s.got)} bought`, s.promised > 0 && tx`${num(s.promised)} promised`, s.used > 0 && tx`${num(s.used)} used`].filter(Boolean).join(' · ');
    return [h('p', { class: 'describe' }, 'People with good food, comfort and a little luxury use up less love. What you have to spare you can trade.'),
      game.comforts.length > 0 ? h('ul', { class: 'comforts' }, game.comforts.map(comfort)) : h('p', { class: 'hint' }, 'Nobody asks for goods yet. That begins when your kingdom is bigger.'),
      wedding(game),
      h('h3', {}, 'Your goods, each day'),
      rows.length ? h('ul', { class: 'sea-list goods-list' }, rows.map(s => entry(s.good, h('p', {}, parts(s)), h('b', { class: `goods-spare ${s.spare ? 'gain' : ''}` }, s.spare ? tx`${num(s.spare)} spare` : 'none spare'))))
        : h('p', { class: 'hint' }, 'You make no goods yet. Mills, sawmills, farms and fisheries do.'),
      game.rivals.awake && none.length > 0 && h('p', { class: 'hint' }, none.map(([good, id]) => tx`${good} can only come from ${RIVALS.find(r => r.id === id).name}.`).join(' '), ' ', 'Spices make festivals stronger, iron makes upgrades cheaper.')];
  }

  // ---------- trade ----------
  let moreOpen = false;
  function tradePage(game, nav, id) {
    const all = game.rivals, r = all.list.find(o => o.id === id), { info } = r;
    if (r.status === 'joined' || r.status === 'conquered') return h('p', { class: 'rival-state' }, icon('crown'), tx`${info.name} is part of your kingdom. Its goods come without a deal.`);
    if (r.atWar) return [h('p', { class: 'rival-state war' }, icon('swords'), tx`You are at war with ${info.name}.`), h('p', { class: 'hint' }, 'There is no trade until there is peace.')];
    const running = all.deals.filter(d => d.rival === id), offers = [...all.dealOffers(id)].sort((a, b) => !!b.counter - !!a.counter), rows = marketRows(game, id);
    const good = rows.filter(m => m.match), rest = rows.filter(m => !m.match);
    const accept = o => { if (onRival('acceptDeal', id, o.id)) nav.say(tx`The deal with ${info.name} is made.`); };
    const table = list => h('ul', { class: 'market' }, list.map(m => marketRow(m, nav, id)));
    const start = good.find(m => !m.rests) ?? rows.find(m => m.side && !m.rests);
    return [
      start && button('btn-rose trade-own', 'Make your own offer', () => open(nav, id, start.good, start.side), null, { 'data-k': 'own' }),
      running.length > 0 && [h('h3', {}, 'Running deals'), h('ul', { class: 'deals' }, running.map(d => h('li', {}, terms(d), h('p', { class: 'deal-foot' }, icon('moon'), tx`every day, ${days(Math.max(0, d.until - game.day))} left`))))],
      offers.length > 0 && [h('h3', {}, tx`Offers from ${info.name}`), h('ul', { class: 'deals' }, offers.map(o => { const no = o.reason || (o.ok === false ? 'Not possible now.' : '');
        return h('li', {}, o.counter && h('p', { class: 'deal-note' }, icon('undo'), 'Their answer to your proposal'), terms(o), h('div', { class: 'deal-foot' }, icon('moon'), h('span', {}, tx`every day for ${days(o.days)}`), orderButton(`deal-${o.id}`, 'Accept', () => accept(o), { disabled: !!no })), why(no)); }))],
      h('div', { class: 'market-head' }, h('h3', {}, 'Propose a deal'), canSwap(rows) && button('btn-small btn-wood', 'Swap goods', () => open(nav, id, null, 'swap'), 'move', { 'data-k': 'swap' })),
      good.length > 0 ? table(good) : h('p', { class: 'hint' }, rows.length ? 'Right now neither of you lacks what the other can spare.' : 'Neither of you has anything to spare now. Build more workshops, or come back later.'),
      rest.length > 0 && h('details', { class: 'planner', open: moreOpen, ontoggle: e => { moreOpen = e.currentTarget.open; } }, h('summary', { 'data-k': 'more-goods' }, tx`Other goods (${rest.length})`), table(rest))];
  }
  function marketRow(m, nav, id) {
    const mine = m.mine.spare > 0 ? ['gain', tx`${num(m.mine.spare)} spare`] : m.want ? ['need', 'wanted'] : ['', m.mine.made || m.mine.got ? 'all in use' : 'none'];
    const theirs = m.needs > 0 ? ['need', tx`need ${num(m.needs)}`] : m.theirs.spare > 0 ? ['gain', tx`${num(m.theirs.spare)} spare`] : ['', m.theirs.made || m.theirs.got ? 'all in use' : 'none'];
    const cell = (who, [cls, words]) => h('span', { class: `market-cell ${cls}` }, h('small', {}, who), words);
    const sell = m.side !== 'in', go = button('btn-small btn-wood', sell ? 'Sell' : 'Buy', () => open(nav, id, m.good, m.side), null,
      { disabled: m.rests > 0 || !m.side, 'data-k': `propose-${m.good}`, 'aria-label': `${tr(sell ? 'Sell' : 'Buy')}: ${tr(m.good.toLowerCase())}` });
    return h('li', {}, h('b', {}, m.good), cell('You', mine), cell('They', theirs), go, m.rests > 0 && h('p', { class: 'market-rest' }, icon('moon'), tx`They will not talk about it for ${days(m.rests)}.`));
  }

  // ---------- the proposal ----------
  /** The proposal on the page. It outlives a redraw of the panel. own: the player chose the money, so it no longer follows the goods. */
  let draft = null;
  const keyOf = p => [p.rival, p.good, p.side].join();
  /** Every tap on a good starts a new one. */
  const open = (nav, rival, good, side) => { draft = null; nav.go('propose', { rival, good, side }); };
  /** param: { rival, good, side: 'out' | 'in' | 'swap' } */
  function proposePage(game, nav, param) {
    const all = game.rivals, id = param.rival, r = all.list.find(o => o.id === id);
    if (draft?.key !== keyOf(param)) draft = { ...firstOffer(game, id, param.good, param.side), key: keyOf(param), money: 0, own: false, answer: null };
    if (r.atWar || !['free', 'ally'].includes(r.status)) return tradePage(game, nav, id);
    return draft.answer ? answerPage(game, nav, id, r.info) : editor(game, nav, id, r.info);
  }
  const offerNow = () => ({ out: draft.out, in: draft.in, money: draft.money, days: draft.days });
  function turn(nav, answer) {
    draft.answer = answer; nav.update(); nav.say(''); // the page says it already
    const said = document.querySelector('.barter-answer');
    if (said) { said.closest('.paper').scrollTop = 0; said.focus({ preventScroll: true }); }
  }

  /** Every change writes only its own words, so nothing jumps and the focus stays. */
  function editor(game, nav, id, info) {
    const all = game.rivals, rows = marketRows(game, id), spare = (m, side) => m?.[side === 'out' ? 'mine' : 'theirs'].spare ?? 0;
    let range, fair = 0;
    const sides = { out: side('out', 'You give each day'), in: side('in', 'You get each day') };
    function side(way, label) {
      const usable = rows.filter(m => spare(m, way) > 0 || draft[way]?.good === m.good), wish = m => way === 'out' ? m.needs > 0 : m.want > 0;
      const option = m => h('option', { value: m.good, selected: draft[way]?.good === m.good }, m.good);
      const group = (words, list) => list.length > 0 && h('optgroup', { label: tr(words) }, list.map(option));
      const pick = h('select', { class: 'barter-pick', 'aria-label': label, 'data-k': `pick-${way}`, onchange: e => { draft[way] = e.currentTarget.value ? load(rows.find(m => m.good === e.currentTarget.value), way) : null; goodsChanged(); } },
        h('option', { value: '' }, 'No goods'), group(way === 'out' ? 'They need this' : 'Your people want this', usable.filter(wish)), group('Other goods', usable.filter(m => !wish(m))));
      const by = n => () => { const g = draft[way], to = clamp(g.n + n, 1, Math.max(1, spare(rows.find(m => m.good === g.good), way))); if (to !== g.n) { draft[way] = { ...g, n: to }; goodsChanged(); } };
      const less = iconButton('', 'Fewer', 'minus', by(-1), { 'data-k': `${way}-less` }), more = iconButton('', 'More', 'plus', by(1), { 'data-k': `${way}-more` }), count = h('output', { 'aria-live': 'polite' }), chosen = h('span', { class: 'barter-chosen', 'aria-hidden': 'true' }), note = h('p', { class: 'hint' });
      const steps = h('div', { class: 'stepper', role: 'group', 'aria-label': `${tr(label)}: ${tr('how many')}` }, less, count, more);
      const show = () => {
        const g = draft[way], m = g && rows.find(o => o.good === g.good), have = spare(m, way), other = draft[way === 'out' ? 'in' : 'out']?.good;
        steps.classList.toggle('off', !g); setText(chosen, g?.good ?? 'No goods'); // the closed list has room for the name only
        for (const o of pick.querySelectorAll('option')) if (o.value) {
          const row = rows.find(q => q.good === o.value);
          o.disabled = o.value === other || row.rests > 0;
          setText(o, `${tr(o.value)} (${row.rests > 0 ? tx`rests ${days(row.rests)}` : tx`${num(spare(row, way))} spare`})`);
        }
        note.hidden = !g; if (!g) return;
        setText(count, num(g.n));
        // Not disabled: a button that is would lose the focus.
        less.setAttribute('aria-disabled', g.n <= 1); more.setAttribute('aria-disabled', g.n >= have);
        setText(note, way === 'out' ? m?.needs ? tx`You can spare ${num(have)}. They need ${num(m.needs)}.` : tx`You can spare ${num(have)}. They have enough of it.` : m?.want ? tx`They can spare ${num(have)}. Your people want it.` : tx`They can spare ${num(have)}.`);
      };
      return { show, el: h('section', { class: 'barter-side' }, h('b', {}, label), h('div', { class: 'barter-row' }, h('div', { class: 'barter-choose' }, pick, chosen), steps), note) };
    }

    // Buying, the slider shows what the player pays, so that more is always to the right. In a swap the money can go either way.
    const buying = () => !!draft.in && !draft.out, shown = () => buying() ? -draft.money : draft.money;
    const setMoney = to => { draft.money = clamp(buying() ? -to : to, range.lo, range.hi) || 0; draft.own = true; showMoney(); showChance(); };
    const slider = h('input', { type: 'range', step: 1, 'aria-label': 'Money each day', 'data-k': 'money', oninput: e => setMoney(+e.currentTarget.value) });
    const amount = h('output', { class: 'barter-money' }), nudge = by => () => setMoney((by > 0 ? Math.floor : Math.ceil)(shown() / range.step + by * 1e-9) * range.step + by * range.step);
    const less = iconButton('', 'Less money', 'minus', nudge(-1), { 'data-k': 'money-less' }), more = iconButton('', 'More money', 'plus', nudge(1), { 'data-k': 'money-more' });
    const ends = h('div', { class: 'barter-ends', 'aria-hidden': 'true' }, h('span', {}, 'You pay'), h('span', {}, 'You get'));
    const fairButton = h('button', { type: 'button', class: 'link barter-fair', 'data-k': 'fair', onclick: () => { draft.own = false; draft.money = fair; showMoney(); showChance(); } });
    const words = n => n < 0 ? tx`you pay ${cash(-n)}` : n > 0 ? tx`you get ${cash(n)}` : 'no money';
    function showMoney() {
      const [lo, hi] = buying() ? [0, -range.lo] : [range.lo, range.hi], at = shown();
      slider.min = lo; slider.max = hi; slider.value = at; slider.disabled = lo === hi;
      slider.setAttribute('aria-valuetext', tr(words(draft.money)));
      setText(amount, words(draft.money)); ends.hidden = !(draft.in && draft.out);
      less.setAttribute('aria-disabled', at <= lo); more.setAttribute('aria-disabled', at >= hi);
      const same = draft.money === fair;
      fairButton.classList.toggle('off', !(draft.in || draft.out)); setText(fairButton, same ? 'This is a fair price' : tx`Fair price: ${words(fair)}`); fairButton.setAttribute('aria-disabled', same);
    }

    const share = h('output', { class: 'barter-chance' }), word = h('b'), meter = bar('meter-leaf', 'Chance of a yes'), odds = h('div', { class: 'barter-odds' }, share, h('div', {}, word, meter.el)), not = h('p', { class: 'barter-not' });
    const reasons = h('ul', { class: 'reasons' }), lead = h('ul', { class: 'reasons barter-lead', 'aria-hidden': 'true' }), send = button('btn-rose', 'Propose', () => {
      const deal = offerNow(), said = onRival('propose', id, deal); // the answer redraws the panel, and the draft gets the price of the next deal
      if (said) turn(nav, { ...said, deal }); else showChance();
    }, null, { 'data-k': 'send' });
    function showChance() {
      const q = draft.out || draft.in ? all.quote(id, offerNow()) : { ok: false, reason: 'Choose goods to give or to get.' }, p = Math.round((q.chance ?? 0) * 100);
      odds.hidden = !q.ok; not.hidden = q.ok; send.disabled = !q.ok;
      setText(not, q.ok ? '' : q.reason || 'Not possible now.');
      if (q.ok) { setText(share, `${p}%`); setText(word, chanceWord(q.chance)); meter.set(q.chance, `${p}%`); meter.el.className = `meter ${q.chance >= 0.55 ? 'meter-leaf' : 'meter-rose'}`; }
      const list = q.ok ? q.why ?? [] : [], first = (q.chance < 0.7 && list.find(w => !w.good)) || list[0]; // what to change, or what speaks for it
      const room = reasons.offsetHeight;
      const line = w => h('li', { class: w.good ? 'gain' : 'loss' }, h('span', { class: `mark ${w.good ? '' : 'flip'}`, role: 'img', 'aria-label': w.good ? 'Helps' : 'Hurts' }, icon('up')), h('span', {}, w.text));
      reasons.replaceChildren(...list.map(line)); lead.replaceChildren(...first ? [line(first)] : []);
      // The list keeps the room it once had, or the page would move under the finger.
      reasons.style.minHeight = Math.max(room, reasons.offsetHeight) + 'px';
    }
    function priced() {
      const o = offerNow(), any = o.out || o.in;
      range = any ? moneyRange(all, id, o) : { step: 1, lo: 0, hi: 0 };
      fair = any ? clamp(Math.round(all.fairMoney(id, o)), range.lo, range.hi) || 0 : 0;
      if (draft.own) { range.lo = o.in ? Math.min(range.lo, draft.money) : 0; range.hi = o.out ? Math.max(range.hi, draft.money) : 0; }
      draft.money = draft.own ? clamp(draft.money, range.lo, range.hi) || 0 : fair;
    }
    function goodsChanged() { priced(); sides.out.show(); sides.in.show(); showMoney(); showChance(); }
    const term = n => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'deal-days', checked: draft.days === n, 'data-k': `days-${n}`, onchange: () => { draft.days = n; goodsChanged(); } }), h('span', {}, days(n)));
    const page = h('div', { class: 'barter' }, sides.out.el, sides.in.el,
      h('section', { class: 'barter-side' }, h('div', { class: 'barter-head' }, h('b', {}, 'Money'), amount), h('div', { class: 'barter-slide' }, less, slider, more), h('div', { class: 'barter-under' }, ends, fairButton)),
      h('fieldset', { class: 'choices barter-days' }, h('legend', {}, 'For how long'), [5, 10, 20].map(term)),
      h('section', { class: 'barter-why' }, h('h3', {}, tx`What ${info.ruler} thinks`), reasons),
      h('div', { class: 'dialog-actions barter-foot' }, lead, h('div', { class: 'barter-say', role: 'status' }, odds, not), send));
    goodsChanged();
    return page;
  }

  /** What they said, in place of the editor. */
  function answerPage(game, nav, id, info) {
    const all = game.rivals, { accepted, text: said, deal, counter } = draft.answer;
    const head = (cls, i, words) => h('div', { class: `barter-answer ${cls}`, tabindex: -1, role: 'status' }, icon(i), h('div', {}, h('b', {}, words), said && h('p', {}, said)));
    const done = (label, cls = 'btn-wood') => button(cls, label, () => nav.back(), null, { 'data-k': 'done' });
    const length = o => h('p', { class: 'deal-foot' }, icon('moon'), tx`every day for ${days(o.days)}`);
    if (accepted) return h('div', { class: 'barter' }, head('yes', 'hands', tx`${info.ruler} agrees`), h('div', { class: 'deal-card' }, terms(deal), length(deal)), h('div', { class: 'barter-buttons' }, done('Done', 'btn-rose')));
    const back = counter && all.dealOffers(id).find(o => counter.id !== undefined ? o.id === counter.id : o.counter && sameOffer(o, counter)), no = counter && (back ? back.reason || (back.ok === false ? 'Not possible now.' : '') : 'This offer is gone.');
    const resting = [deal.out, deal.in].filter(Boolean).map(g => [g.good, all.resting(id, g.good)]).filter(([, n]) => n > 0);
    const rests = resting.map(([good, n]) => h('p', { class: 'hint' }, tx`They will talk about ${good.toLowerCase()} again in ${days(n)}.`));
    if (!counter) return h('div', { class: 'barter' }, head('no', 'broken', tx`${info.ruler} says no`), h('div', { class: 'deal-card' }, terms(deal), length(deal)), rests, h('div', { class: 'barter-buttons' }, done('Back to trade')));
    return h('div', { class: 'barter' }, head('no', 'undo', tx`${info.ruler} wants something else`), h('h3', {}, 'You proposed'), h('div', { class: 'deal-card past' }, terms(deal), length(deal)),
      h('h3', {}, 'They offer'), h('div', { class: 'deal-card' }, terms(counter), length(counter), why(no)),
      h('div', { class: 'barter-buttons' }, done('Not now', 'btn-plain'), button('btn-rose', 'Accept', () => { if (onRival('acceptDeal', id, back.id)) turn(nav, { accepted: true, deal: counter }); else nav.update(); }, 'check', { disabled: !!no, 'data-k': 'accept' })),
      h('p', { class: 'hint' }, 'You can also decide later: this offer waits a few days on the trade page.'), rests);
  }

  return { goodsPage, tradePage, proposePage, wedding, goodsFact };
}
