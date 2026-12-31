// The World Fair: looking at the kingdoms that others share, giving them flowers, and sharing one's own. Nobody has to sign in for any of it.
// Everything about a kingdom there comes from strangers: names are only ever text, see typed(), and its save goes the way of a visit, see visit.js.
import { h, icon, button, dropdown, setText } from '../ui/dom.js';
import { tx, tr, language } from '../language/lang.js';
import { RANKS } from '../rules/game.js';
import { STARTS } from '../rules/land/lands.js';
import { keeps, playing } from '../saves/shelf.js';
import { typed, factsOf, factsLine } from '../ui/pages/share.js';
import { visited } from '../saves/visit.js';
import { forOthers } from '../saves/transfer.js';
import { ask, asDevice, asPlayer, cardFrom, cardsFrom, kept, served, session } from './remote.js';

const NOTES = 'kingdom-of-love-fair'; // { given: the kingdoms that got flowers from here, from: { id at the fair: id on the shelf } }
const MOST_GIVEN = 2000;
function notes() {
  const n = kept.get(NOTES);
  return { given: Array.isArray(n?.given) ? n.given.filter(id => typeof id === 'string') : [], from: n?.from && typeof n.from === 'object' ? n.from : {} };
}
const note = change => { const n = notes(); change(n); n.given = n.given.slice(-MOST_GIVEN); return kept.set(NOTES, n); };

const SAYS = {
  bad_name: 'A name has 1 to 40 letters, and no links.', full: 'You already show 20 kingdoms. Remove one first.', not_found: 'This kingdom is no longer at the fair.',
  theme_over: 'The week of this theme is over.', too_many: 'That was a lot at once. Try again later.', bad_save: 'This kingdom cannot be shown at the fair.', too_large: 'This kingdom cannot be shown at the fair.',
  bad_picture: 'The picture could not be made.', no_session: 'You are signed out. Sign in again first.',
};
/** What to tell the player when a call failed. */
export const saysOf = e => SAYS[e?.code] ?? 'The World Fair cannot be reached now. Try again later.';
const KEYLESS = 'This browser keeps nothing, so it could not remember what is yours. Use another window for this.';

const mapOf = start => STARTS.find(s => s.id === start)?.name ?? tx`Random map ${start}`;
const picture = (card, cls = '') => card.picture ? h('img', { class: `postcard ${cls}`, src: card.picture, alt: '', loading: 'lazy', decoding: 'async', onerror: e => e.target.replaceWith(bare(cls)) }) : bare(cls);
const bare = cls => h('span', { class: `postcard bare ${cls}` }, icon('home'));
/** Does something that takes a while, and not a second time before it is done. The button keeps the focus. */
export const once = (el, run) => { let running = false; return async () => { if (running) return; running = true; el.setAttribute('aria-busy', 'true'); try { await run(); } finally { running = false; el.removeAttribute('aria-busy'); } }; };

/**
 * openDialog: from ui.js. game(): the kingdom on the screen. onPhoto(): its picture as a data URL, or ''. onVisitFair(id): goes there. Without onPhoto, on a visit, one can look and give flowers but not share.
 */
export function createFair({ openDialog, game, onPhoto, onVisitFair }) {
  let calendar = null; // { week: { id, theme }, month: start }
  async function askCalendar() {
    if (calendar) return calendar;
    const { week, month } = await ask('GET', '/v1/fair/calendar'), theme = week?.theme?.[language] ?? week?.theme?.en;
    return calendar = { week: typeof week?.id === 'string' && typeof theme === 'string' ? { id: week.id.slice(0, 10), theme: theme.slice(0, 60) } : null, month: typeof month?.start === 'string' ? month.start.slice(0, 20) : null };
  }

  /** A button that gives a bouquet, or takes it back, with how many there are. */
  function flowers(card, cls = 'btn-plain') {
    const number = h('b'), words = h('span'), el = h('button', { type: 'button', class: `btn flowers ${cls}` }, icon('spring'), number, words);
    const tell = () => {
      const given = notes().given.includes(card.id);
      number.textContent = String(card.flowers); el.setAttribute('aria-pressed', String(given));
      setText(words, given ? 'Flowers given' : 'Give flowers');
    };
    const said = h('p', { class: 'hint', role: 'status' });
    el.addEventListener('click', once(el, async () => {
      const given = notes().given.includes(card.id), as = asDevice(true);
      setText(said, '');
      if (!as) return setText(said, KEYLESS);
      try {
        const answer = await ask(given ? 'DELETE' : 'PUT', `/v1/fair/kingdoms/${card.id}/bouquet`, { as });
        note(n => { n.given = n.given.filter(id => id !== card.id); if (!given) n.given.push(card.id); });
        if (Number.isInteger(answer.flowers)) card.flowers = answer.flowers;
        tell(); card.told?.();
      } catch (e) { setText(said, saysOf(e)); }
    }));
    tell();
    return { el, said };
  }

  function report(card) {
    let reason = 'name';
    const reasons = [['name', 'The name'], ['picture', 'The picture'], ['other', 'Something else']], said = h('p', { class: 'hint', role: 'status' });
    const send = button('btn-rose', 'Report', null, 'flag');
    const dialog = openDialog({ title: 'Report this kingdom', cls: 'dialog-move', body: h('div', { class: 'dialog-body' },
      h('p', { class: 'describe' }, typed(card.name)), h('p', { class: 'hint' }, 'Whoever looks after the fair will see it and decide. Nobody learns who reported it.'),
      h('fieldset', { class: 'choices' }, h('legend', {}, 'What is wrong?'), reasons.map(([id, name]) => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'reason', value: id, checked: id === reason, onchange: () => { reason = id; } }), h('span', {}, name)))),
      said, h('div', { class: 'dialog-actions' }, send)) });
    send.addEventListener('click', once(send, async () => {
      const as = asDevice(true);
      if (!as) return setText(said, KEYLESS);
      try { await ask('POST', `/v1/fair/kingdoms/${card.id}/report`, { as, body: { reason } }); } catch (e) { return setText(said, saysOf(e)); }
      send.remove(); setText(said, 'Thank you. It will be looked at.'); dialog.querySelector('h2').focus();
    }));
  }

  /** One kingdom from close by, and what can be done with it. */
  function showOne(card) {
    const flower = flowers(card), look = visited?.card?.id !== card.id && button('btn-rose', 'Look around', () => { dialog.shut(); onVisitFair(card.id); }, 'search');
    const dialog = openDialog({ title: '', cls: 'dialog-one', body: h('div', { class: 'dialog-body' }, picture(card), h('p', { class: 'describe' }, factsLine(card)),
      h('p', { class: 'hint' }, tx`Map: ${mapOf(card.start)}`, card.theme && calendar?.week?.id === card.theme && [' · ', tr('For the theme of this week')]),
      h('div', { class: 'link-buttons' }, look, flower.el), flower.said, h('button', { type: 'button', class: 'link', onclick: () => report(card) }, 'Report this kingdom')) });
    dialog.querySelector('h2').append(typed(card.name));
  }

  // ---------- looking around ----------
  function cardEl(card) {
    const number = h('b');
    card.told = () => { number.textContent = String(card.flowers); }; card.told();
    return h('li', {}, h('button', { type: 'button', class: 'fair-card', onclick: () => showOne(card) }, picture(card), h('span', { class: 'fair-name' }, typed(card.name)), h('span', { class: 'hint' }, factsLine(card)),
      h('span', { class: 'fair-flowers' }, icon('spring'), number, h('span', { class: 'sr' }, ' ', 'Flowers'))));
  }
  function showFair() {
    const list = h('ul', { class: 'fair-list' }), said = h('p', { class: 'hint', role: 'status' }), choices = h('div', { class: 'fair-choices' });
    let sort = 'new', only = '', next = null, turn = 0, seen = new Set();
    const more = button('btn-wood', 'Show more', null, null, { hidden: true });
    async function load(first) {
      const now = ++turn, ask1 = new URLSearchParams({ sort });
      if (first) { next = null; seen = new Set(); list.replaceChildren(); }
      if (only === 'week') ask1.set('theme', calendar.week.id);
      if (only === 'month') ask1.set('start', calendar.month);
      if (next) ask1.set('after', next);
      more.hidden = true; setText(more.lastChild, 'Show more'); setText(said, 'Asking the World Fair…');
      try {
        const page = await ask('GET', `/v1/fair/kingdoms?${ask1}`);
        if (now !== turn) return;
        const cards = cardsFrom(page.kingdoms).filter(c => !seen.has(c.id) && seen.add(c.id));
        next = typeof page.next === 'string' ? page.next : null;
        const had = document.activeElement === more, items = cards.map(cardEl);
        list.append(...items); more.hidden = !next;
        if (had && !next) items[0]?.firstChild.focus();
        setText(said, seen.size ? '' : only ? 'Nobody has shown one for this yet.' : 'Nobody shows a kingdom yet. Yours could be the first.');
      } catch (e) { if (now === turn) { setText(said, saysOf(e)); setText(more.lastChild, 'Try again'); more.hidden = false; } }
    }
    more.addEventListener('click', () => load(!seen.size));
    choices.append(dropdown('Sort by', [{ id: 'new', name: 'Newest' }, { id: 'flowers', name: 'Most flowers' }], sort, id => { sort = id; load(true); }).el);
    openDialog({ title: 'World Fair', cls: 'dialog-fair', body: h('div', { class: 'dialog-body' },
      h('p', { class: 'describe' }, 'Kingdoms that players show to everyone. Look around in them: your own stays as it is.'),
      onPhoto && h('div', { class: 'fair-own' }, button('btn-rose btn-small', 'Show mine', () => showSharing(), 'flag'), button('btn-plain btn-small', 'What I show', () => showMine(), 'list')),
      choices, list, said, h('div', { class: 'link-buttons' }, more)) });
    load(true);
    askCalendar().then(({ week, month }) => {
      const some = [{ id: '', name: 'All kingdoms' }, week && { id: 'week', name: tx`This week: ${week.theme}` }, month && { id: 'month', name: tx`On the map of the month: ${month}` }].filter(Boolean);
      if (choices.isConnected && some.length > 1) choices.append(dropdown('Show', some, only, id => { only = id; load(true); }).el);
    }, () => {}); // without the calendar all kingdoms are there all the same
  }

  // ---------- one's own ----------
  /** What this device shared, and what the account did: [{ card, as }]. */
  async function askMine() {
    const lists = await Promise.all([asPlayer(), asDevice()].filter(Boolean).map(async as => cardsFrom((await ask('GET', '/v1/fair/mine', { as })).kingdoms).map(card => ({ card, as }))));
    return lists.flat();
  }
  /** card, as: change that one; without them a new one is shared. today: whether the kingdom on the screen takes the place of what is there. */
  function showSharing({ card = null, as = null, today = !card, then } = {}) {
    const now = game(), worth = !now.over && (now.day > 1 || now.figures.length > 1);
    if (today && !worth) return openDialog({ title: 'Nothing to show yet', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, 'Build a little first. Then come back and show your kingdom.')), actions: [{ label: 'Close', cls: 'btn-rose', focus: true }] });
    if (!as && !session() && !keeps()) return openDialog({ title: 'World Fair', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, KEYLESS)), actions: [{ label: 'Close', cls: 'btn-rose', focus: true }] });
    const image = today ? onPhoto() : '', me = playing(), said = h('p', { class: 'hint', role: 'status' });
    const field = h('input', { type: 'text', class: 'link-field', 'aria-label': 'Name that everyone sees', maxlength: 40, autocomplete: 'off' });
    field.value = card?.name || me.name || tr(RANKS[now.rank].name);
    let week = null, before = null; // before: the ids that were there already
    const box = h('input', { type: 'checkbox' }), theme = h('label', { class: 'choice', hidden: true }, box, h('span'));
    askCalendar().then(c => { if (!(week = c.week)) return; box.checked = card?.theme === week.id; setText(theme.lastChild, tx`For the theme of this week: ${week.theme}`); theme.hidden = false; }, () => {});
    if (!card) askMine().then(all => { before = new Set(all.map(m => m.card.id)); }, () => {});
    const send = button('btn-rose', card ? 'Change it for everyone' : 'Show it to everyone', null, 'check');
    const form = h('form', { class: 'dialog-body', onsubmit: e => { e.preventDefault(); if (!send.disabled) go(); } },
      today ? image ? h('img', { class: 'postcard', src: image, alt: 'The picture that others get' }) : h('p', { class: 'reason' }, 'The picture could not be made.') : picture(card),
      today && h('p', { class: 'describe' }, factsOf(now)), h('label', { class: 'fair-field' }, h('span', {}, 'Name that everyone sees'), field), theme,
      !card && (session() ? h('p', { class: 'hint' }, 'It belongs to your account: you can change or remove it wherever you are signed in.')
        : h('p', { class: 'reason' }, 'Only this device can change or remove it. If you clear this browser or lose the device, you can no longer do that.')),
      h('p', { class: 'hint' }, today ? 'Everyone can see the picture, the name and the whole kingdom as it is today, with all its numbers. Do not write your real name.' : 'Do not write your real name.'),
      said, h('div', { class: 'dialog-actions' }, h('button', { type: 'button', class: 'btn btn-plain', onclick: () => dialog.shut() }, h('span', {}, 'Not now')), send));
    send.type = 'submit'; if (today && !image) send.disabled = true;
    const dialog = openDialog({ title: card ? 'Change what you show' : 'Show it at the World Fair', cls: 'dialog-share dialog-to-fair', body: form });
    const go = once(send, async () => {
      const name = field.value.trim(), who = as ?? asPlayer() ?? asDevice(true);
      if (!name) { field.focus(); return setText(said, SAYS.bad_name); }
      if (!who) return setText(said, KEYLESS);
      const body = { name, ...(today && { save: forOthers(now), picture: image }), ...(week && box.checked ? { theme: week.id } : week && card?.theme === week.id ? { theme: null } : {}) };
      setText(said, 'Sending…');
      let done;
      try { done = cardFrom(card ? await ask('PATCH', `/v1/fair/kingdoms/${card.id}`, { as: who, body }) : await ask('POST', '/v1/fair/kingdoms', { as: who, body })); } catch (e) {
        if (e.code === 'theme_over') { calendar = null; theme.hidden = true; box.checked = false; week = null; }
        // The answer may have got lost on its way back: then it is there already, and sending it again would show it twice.
        if (e.code === 'away' && !card) try { done = before && (await askMine()).find(m => !before.has(m.card.id) && m.card.name === name)?.card; } catch { return setText(said, 'No answer came. Look under “What I show” before you try again.'); }
        if (!done) return setText(said, saysOf(e));
      }
      if (done && today) note(n => { n.from[done.id] = me.id; });
      dialog.shut();
      if (then) return then();
      openDialog({ title: 'Everyone can see it now', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, 'It stays as it is today until you change it. You find it under World Fair, “What I show”.')),
        actions: [{ label: 'What I show', cls: 'btn-plain', run: showMine }, { label: 'Close', cls: 'btn-rose', focus: true }] });
    });
  }

  function showMine() {
    const list = h('ul', { class: 'kingdoms' }), said = h('p', { class: 'hint', role: 'status' });
    const small = (label, run, cls = 'btn-plain') => button(`btn-small ${cls}`, label, run);
    async function draw() {
      setText(said, 'Asking the World Fair…');
      let mine;
      try { mine = await askMine(); } catch (e) { return setText(said, saysOf(e)); }
      const { from } = notes(), here = playing().id;
      list.replaceChildren(...mine.map(({ card, as }) => h('li', { class: 'kingdom' }, picture(card),
        h('div', { class: 'kingdom-words' }, h('b', {}, typed(card.name), card.hidden && h('span', { class: 'badge' }, 'Hidden')), h('p', {}, factsLine(card)),
          h('p', { class: 'hint' }, card.flowers === 1 ? 'One bouquet' : tx`${card.flowers} bouquets`, session() && as.startsWith('Device') && [' · ', tr('Belongs to this device')]), card.hidden && h('p', { class: 'why' }, 'Whoever looks after the fair took it out. Only you see it here.')),
        h('div', { class: 'kingdom-do' }, !card.hidden && small('Look', () => showOne(card)), small('Change', () => showSharing({ card, as, then: draw })),
          (!Object.hasOwn(from, card.id) || from[card.id] === here) && small('Show it as today', () => showSharing({ card, as, today: true, then: draw })), small('Remove', () => askRemove(card, as))))));
      setText(said, mine.length ? session() ? '' : 'Only this device can change or remove these.' : 'You show no kingdom yet.');
    }
    const askRemove = (card, as) => openDialog({ title: 'Remove it from the fair?', cls: 'dialog-destroy', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, typed(card.name), ', ', factsLine(card)),
      h('p', { class: 'reason' }, 'It disappears for everyone, with its flowers. Your own kingdom stays.')),
      actions: [{ label: 'Keep it', cls: 'btn-plain', focus: true }, { label: 'Remove', cls: 'btn-rose', icon: 'destroy', run: async () => {
        try { await ask('DELETE', `/v1/fair/kingdoms/${card.id}`, { as }); } catch (e) { if (e.code !== 'not_found') return setText(said, saysOf(e)); }
        note(n => { delete n.from[card.id]; });
        await draw();
      } }] });
    openDialog({ title: 'What I show', cls: 'dialog-shelf', body: h('div', { class: 'dialog-body' }, list, said) });
    draw();
  }

  /** Why there is nothing to see at the address of this visit, and the way home. */
  const showMissing = (leave, leaveWords) => openDialog({ title: visited.missing === 'gone' ? 'This kingdom is gone' : visited.missing ? 'The World Fair is away' : 'This kingdom cannot be shown', onDismiss: leave, body: h('div', { class: 'dialog-body' },
    h('p', { class: 'describe' }, visited.missing === 'gone' ? 'It is no longer at the World Fair.' : visited.missing ? 'It cannot be reached now. Try again later.' : 'It could not be read. A newer version of the game may help.'), h('p', { class: 'hint' }, 'Your own kingdom is as you left it.')),
    actions: [visited.missing === 'away' && { label: 'Try again', cls: 'btn-plain', run: () => location.reload() }, { label: leaveWords, cls: 'btn-rose', icon: 'home', focus: true, run: leave }].filter(Boolean) });

  return { served, showFair, showSharing, showMine, showMissing, flowers, report };
}
