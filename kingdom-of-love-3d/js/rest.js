// Good places to stop and ways back: the page at the end of a year, the sleeping town, the card for whoever returns, and the shelf of kingdoms.
import { RANKS, DEEDS, DIFFICULTIES } from './game.js';
import { h, icon, button, setText, num, cash, people, lovePercent, wishText } from './dom.js';
import { tx, tr, language } from './lang.js';
import { WEATHER, SEVERITY_NAMES } from './weather.js';
import * as shelf from './shelf.js';
import { STARTS, startNow } from './lands.js';

const TOLD = 'kingdom-of-love-told'; // that Safari forgets has been said at the end of a year
const UNKEPT = 'This browser does not keep your kingdom. Copy the link before you close or refresh the page.';
/** Safari on a phone or tablet, not started from the home screen. Only there does the browser know this word. */
const inSafari = () => navigator.standalone === false && navigator.maxTouchPoints > 0 && !window.Capacitor; // the app keeps them
const safariHint = () => h('p', { class: 'hint' }, 'Safari may delete kingdoms after some weeks without a visit. The game on your home screen keeps them: Share, then Add to Home Screen. A link takes your kingdom there: Menu, Move to another browser.');
/** The best of a year: [{ icon, text }]. past: how the kingdom stood when it began. */
export function bestOf(game, past) {
  const out = [], deeds = game.done.slice(past.done).map(id => DEEDS.find(d => d.id === id)?.name).filter(Boolean);
  const isles = game.settled.map(l => l.name).filter(n => !past.islands.includes(n)), won = game.rivals.list.filter(r => r.status !== 'free' && !past.won.includes(r.id)).map(r => r.info.name);
  if (game.rank > past.rank) out.push({ icon: 'crown', text: tx`Your kingdom is now a ${RANKS[game.rank].name}` });
  if (isles.length) out.push({ icon: 'ship', text: tx`Newly settled: ${isles.join(', ')}` });
  if (won.length) out.push({ icon: 'hands', text: tx`Won over: ${won.join(', ')}` });
  if (deeds.length) out.push({ icon: 'flag', text: deeds.length > 3 ? tx`Goals reached: ${deeds.slice(0, 3).join(', ')} and ${deeds.length - 3} more` : tx`Goals reached: ${deeds.join(', ')}` });
  return out;
}

export function createRest({ root, openDialog, onRest, onWake, onOpen }) {
  const lines = list => h('ul', { class: 'lines' }, list.map(l => h('li', { class: 'line' }, icon(l.icon), h('span', {}, l.text))));

  /** What the new year will be like: how long its seasons are, and the worst weather a station can see coming. */
  function calendar(game) {
    if (!game.hasWeather) return null;
    const seasons = game.seasonsOf(), harsh = game.station.level ? game.outlook(game.lookahead).filter(d => d.severity === 3).reduce((out, d) => { const last = out.at(-1); if (last && last.id === d.id && last.to === d.day - 1) last.to = d.day; else out.push({ id: d.id, from: d.day, to: d.day }); return out; }, []) : [];
    return h('div', { class: 'year-ahead' },
      h('p', { class: 'hint' }, tx`The seasons of year ${game.year}: ${seasons.map(s => `${tr(s.name)} ${s.days}`).join(' · ')} days`),
      harsh.length ? h('p', { class: 'hint' }, tx`Harsh weather ahead: ${harsh.map(s => `${tr(WEATHER[s.id].name)} (${s.from === s.to ? tx`day ${s.from}` : tx`days ${s.from} to ${s.to}`})`).join(', ')}`) : null);
  }
  /** The first morning of a year. then: what comes once the player goes on. */
  function showYear(game, past, picture, then) {
    const row = (name, label, was, now) => h('div', { class: 'fact' }, icon(name), h('dt', {}, label), h('dd', {}, h('span', { class: 'was' }, was), icon('arrow'), h('span', { class: 'sr' }, ' → '), now));
    const fact = (name, label, value) => h('div', { class: 'fact' }, icon(name), h('dt', {}, label), h('dd', {}, value)), taxed = game.tax?.last?.bill ? game.tax.last : null;
    const best = bestOf(game, past), whole = past.day === game.day - game.yearDays;
    let hint = null;
    try { if (inSafari() && !localStorage.getItem(TOLD)) { localStorage.setItem(TOLD, '1'); hint = safariHint(); } } catch { /* private window */ }
    openDialog({
      title: tx`Year ${game.year - 1} is over`, cls: 'dialog-year', onDismiss: then, body: h('div', { class: 'dialog-body' },
        picture && h('img', { class: 'postcard', src: picture, alt: 'Your town' }),
        h('p', { class: 'hint' }, whole ? 'A year ago and today' : tx`Day ${past.day} and today`),
        h('dl', { class: 'facts' }, row('people', 'People', num(past.people), num(game.population)), row('coin', 'Money', cash(past.money), cash(Math.floor(game.money))), row('heart', 'Love', lovePercent(past.love) + '%', lovePercent(game.love) + '%'), taxed && fact('coin', 'Taxes', cash(-taxed.bill))),
        game.taxes?.back !== 0 && game.taxes && h('p', { class: 'hint' }, 'The treasury is below zero. Building waits until it has recovered; everything else goes on.'),
        best.length ? lines(best) : h('p', { class: 'describe' }, 'It was a quiet year.'), calendar(game), hint),
      actions: [{ label: 'Begin the new year', cls: 'btn-plain', run: then }, { label: 'Rest here', cls: 'btn-rose', icon: 'moon', focus: true, run: () => onRest() }],
    });
  }

  /** Nothing but the sleeping town and the way to wake it. kept: whether the browser really holds the kingdom. */
  function showRest(kept) {
    root.classList.add('resting');
    const wake = () => { dialog.shut(); root.classList.remove('resting'); onWake(); };
    const dialog = openDialog({ title: 'The town is asleep', cls: 'dialog-rest', dismissible: false, onBack: wake, body: h('div', { class: 'dialog-body' },
      h('p', { class: 'describe' }, kept ? 'Your kingdom is saved. You can close the game now.' : UNKEPT),
      button('btn-wood', 'Wake the town', wake, 'summer')) });
  }

  /** The kingdom without the interface, and a few buttons for the light. The map moves as ever. */
  function showView({ onLight, onClose }) {
    const back = document.activeElement, pick = (id, label, name) => button('btn-plain btn-small', label, () => { choose(id); onLight(id); }, name, { 'aria-pressed': 'false', 'data-light': id });
    const bar = h('div', { class: 'view-bar', role: 'group', 'aria-label': 'Evening view' }, pick('day', 'Day', 'summer'), pick('evening', 'Evening', 'dusk'), pick('night', 'Night', 'moon'), button('btn-rose btn-small', 'Done', close, 'check'));
    const choose = id => { for (const b of bar.querySelectorAll('[data-light]')) b.setAttribute('aria-pressed', String(b.dataset.light === id)); };
    const escape = e => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); close(); } };
    function close() { removeEventListener('keydown', escape, true); bar.remove(); root.classList.remove('viewing'); back?.focus?.({ preventScroll: true }); onClose(); }
    choose('evening'); root.classList.add('viewing'); root.append(bar); addEventListener('keydown', escape, true); bar.querySelector('[data-light=evening]').focus({ preventScroll: true });
  }

  /** For whoever was away for hours: where things stand. One tap takes it away. */
  function showWelcome(game) {
    const { saving, visitor, wish } = game, care = game.troubles.filter(t => !['goal', 'visitor', 'wish'].includes(t.kind))
      .map(({ urgent, text }) => ({ urgent, text: tr(text).replace(/\. .*/s, '.') })).filter((t, i, all) => all.findIndex(o => o.text === t.text) === i).slice(0, 3); // what is wrong; what to do about it stands behind the bell
    const waited = [visitor && { icon: 'guest', text: tx`${visitor.name} is waiting for you` }, wish && game.wishProgress(wish) < wish.target && { icon: 'heart', text: tx`The people wish: ${wishText(wish).toLowerCase()}` }].filter(Boolean);
    const part = (heading, list) => list.length > 0 && [h('h3', {}, heading), lines(list)];
    openDialog({ title: 'Welcome back', cls: 'dialog-welcome', body: h('div', { class: 'dialog-body' },
      h('p', { class: 'level' }, tx`Day ${game.day}, ${game.season.name.toLowerCase()} of year ${game.year}`),
      saving && part('You were saving for', [{ icon: 'coin', text: `${tr(saving.text)}: ${tr(saving.ready ? 'You can pay for it now' : saving.reason || tx`${cash(saving.have)} of ${cash(saving.cost)}`)}` }]),
      part('What needs care', care.map(t => ({ icon: t.urgent ? 'alert' : 'dot', text: t.text }))), part('What waited for you', waited)),
      actions: [{ label: 'Keep playing', cls: 'btn-rose', icon: 'love', focus: true }] });
  }

  // ---------- the shelf ----------
  const when = at => { const d = new Date(at), old = d.getFullYear() !== new Date().getFullYear(); return d.toLocaleDateString(language, { day: 'numeric', month: 'long', ...(old && { year: 'numeric' }) }); };
  /** game: the one being played, null when there is none. onClose: what comes after it. */
  function showShelf(game, onClose) {
    const box = h('div', { class: 'dialog-body' });
    const dialog = openDialog({ title: 'Saved kingdoms', cls: 'dialog-shelf', body: box, onDismiss: onClose });
    const small = (label, run, cls = 'btn-plain') => button(`btn-small ${cls}`, label, run);
    const row = (k, now) => {
      const facts = k.damaged ? [h('p', { class: 'why' }, 'This kingdom cannot be read. It is kept all the same.')]
        : [h('p', {}, tx`Year ${k.year}, day ${k.day}, ${people(k.people)}`), h('p', { class: 'hint' }, tr(STARTS.find(s => s.id === (k.start?.id ?? 'classic'))?.name ?? ''), ' · ', tr(DIFFICULTIES[k.difficulty]?.name ?? ''), !now && k.at > 0 && [' · ', tx`played last on ${when(k.at)}`])];
      const name = k.name || tr(k.rank || 'A kingdom');
      return h('li', { class: 'kingdom' }, k.picture ? h('img', { class: 'postcard', src: k.picture, alt: '' }) : h('span', { class: 'postcard bare' }, icon(k.damaged ? 'broken' : 'home')),
        h('div', { class: 'kingdom-words' }, h('b', {}, h('bdi', { translate: 'no' }, name), now && h('span', { class: 'badge' }, 'Playing now'), k.retired && h('span', { class: 'badge' }, 'Retired')), k.name && k.rank && h('p', {}, k.rank), facts),
        h('div', { class: 'kingdom-do' }, !now && !k.damaged && small('Open', () => onOpen(k.id, () => dialog.shut()), 'btn-rose'), !k.damaged && small('Rename', () => askName(k, name)), !now && small('Remove', () => askRemove(k, name))));
    };
    const draw = () => {
      const { id, name } = shelf.playing(), list = shelf.list();
      box.replaceChildren(h('ul', { class: 'kingdoms' }, game && row({ id, name, rank: RANKS[game.rank].name, year: game.year, day: game.day, people: game.population, difficulty: game.difficulty, start: startNow() }, true) || '', list.map(k => row(k))),
        list.length ? '' : h('p', { class: 'hint' }, shelf.keeps() ? 'When you start a new kingdom, this one waits here for you.' : UNKEPT), ...(inSafari() ? [safariHint()] : []));
      dialog.querySelector('h2').focus({ preventScroll: true });
    };
    const askName = (k, name) => {
      const field = h('input', { type: 'text', class: 'link-field', 'aria-label': 'Name of the kingdom', maxlength: 40, autocomplete: 'off' });
      field.value = name;
      const save = () => { shelf.rename(k.id, field.value); ask.shut(); draw(); };
      const ask = openDialog({ title: 'Name of the kingdom', cls: 'dialog-move', body: h('form', { class: 'dialog-body link-form', onsubmit: e => { e.preventDefault(); save(); } }, field, h('button', { type: 'submit', class: 'btn btn-rose' }, 'Save')) });
      field.focus(); field.select();
    };
    const askRemove = (k, name) => openDialog({ title: 'Remove this kingdom?', cls: 'dialog-destroy', body: h('div', { class: 'dialog-body' },
      h('p', { class: 'describe' }, h('b', {}, name), k.damaged ? '' : [', ', tx`Year ${k.year}, day ${k.day}, ${people(k.people)}`]), h('p', { class: 'reason' }, 'It will be gone for good.')),
      actions: [{ label: 'Keep it', cls: 'btn-plain', focus: true }, { label: 'Remove', cls: 'btn-rose', icon: 'destroy', run: () => { shelf.remove(k.id); draw(); } }] });
    draw();
  }
  /** The shelf is full: nothing has changed. */
  const showFull = (game, then) => openDialog({ title: 'No room for another kingdom', body: h('div', { class: 'dialog-body' },
    h('p', { class: 'describe' }, 'This browser has no room left, so nothing has changed. Remove a kingdom you no longer need, or take one along as a link.')), onDismiss: then,
    actions: [{ label: 'Close', cls: 'btn-plain', run: then }, { label: 'Saved kingdoms', cls: 'btn-rose', icon: 'home', focus: true, run: () => showShelf(game, then) }] });
  /** A private window keeps nothing, so here a kingdom really would be lost. */
  const askUnkept = (onTake, run) => openDialog({ title: 'This browser keeps no kingdoms', body: h('div', { class: 'dialog-body' },
    h('p', { class: 'reason' }, 'The kingdom you are playing would be gone for good.'), h('p', { class: 'describe' }, 'Take it along as a link first, then you can go on with it later.')),
    actions: [{ label: 'Go on without it', cls: 'btn-plain', run }, { label: 'Take it along', cls: 'btn-rose', icon: 'move', focus: true, run: onTake }] });
  const showUnreadable = then => openDialog({ onDismiss: then, title: 'This kingdom cannot be opened', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, 'It could not be read, or there was no room to put the other one away. Nothing has changed.')), actions: [{ label: 'Close', cls: 'btn-rose', focus: true, run: then }] });

  return { showYear, showRest, showView, showWelcome, showShelf, showFull, askUnkept, showUnreadable };
}
