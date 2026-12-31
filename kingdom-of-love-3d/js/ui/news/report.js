// The note of the morning and the journal.
import { tr, tx } from '../../language/lang.js';
import { LANDS } from '../../rules/game.js';
import { town } from '../../saves/town.js';
import { ICONS, calm, h, icon, iconButton, num, sign, signedCash, signedLove, tone, wishText } from '../dom.js';

/** The note of the morning and the journal. */
export function addNews(ui) {
  const { onVisit, compact, dayNo, openPanel, journalButton, menuButton, noteSpot, guide, rest } = ui;
  // ---------- news: the note of the morning, the journal, and answers to what the player just did ----------
  const LINE_ICONS = { needs: 'crate', tax: 'coin', loan: 'coin', portsOpen: 'ship', stormwatch: 'tower', mega: 'hammer', cellar: 'winter', sea: 'ship', find: 'star', friends: 'ship', deed: 'flag', keepsake: 'crown', royal: 'crown', journey: 'ship', settled: 'ship', cruise: 'heart', ship: 'ship', festival: 'flags', upkeep: 'coin', jobs: 'tools', cold: 'winter', trade: 'coin', guests: 'guest', love: 'heart', left: 'guest', rivalsAwake: 'crown', storm: 'broken', wish: 'heart', granted: 'check', expired: 'broken', rank: 'crown', weather: 'w-fair', visitor: 'guest', season: 'leaf', threat: 'shield', raided: 'swords', invaded: 'swords', battle: 'swords', warDeclared: 'swords', defended: 'shield', unsaved: 'alert', deal: 'coin', dealEnded: 'coin', peace: 'hands', allied: 'hands', joined: 'crown', conquered: 'flag', relation: 'hands', chores: 'hands', chore: 'hands', grown: 'leaf', died: 'leaf' };
  const BAD = ['storm', 'expired', 'threat', 'raided', 'invaded', 'warDeclared', 'lost'], GOOD_NEWS = ['deed', 'keepsake', 'journey', 'settled', 'cruise', 'granted', 'rank', 'defended', 'peace', 'allied', 'joined', 'conquered', 'deal', 'portsOpen'];
  /** An event of the rules as a line of the report: { kind, text, tone, weight, money, love, land, detail }. */
  function lineOf(e) {
    const w = e.wish, base = { kind: e.kind, tone: BAD.includes(e.kind) ? 'bad' : GOOD_NEWS.includes(e.kind) ? 'good' : 'plain', weight: BAD.includes(e.kind) ? 3 : 2 };
    const told = {
      rank: () => ({ text: tx`Your kingdom is now a ${e.rank}`, money: e.reward, weight: 3 }),
      deed: () => ({ text: tx`Goal reached: ${e.deed.name}`, detail: e.deed.text, money: e.deed.money, love: e.deed.love }),
      settled: () => ({ text: tx`${e.land} is settled`, land: e.land, weight: 3 }),
      cruise: () => ({ text: 'The honeymoon ship is home', love: e.voyage?.love }),
      storm: () => ({ text: 'A storm took half the cargo of a ship', love: -4 }),
      wish: () => ({ text: tx`The people wish: ${wishText(w).toLowerCase()}`, weight: 1 }),
      granted: () => ({ text: 'Wish granted', detail: wishText(w), money: w.money, love: w.love }),
      expired: () => ({ text: 'A wish was forgotten', love: -4, weight: 2 }),
      season: () => ({ text: tx`${(e.season?.name ?? ui.lastGame?.season?.name) || 'A new season'} has begun`, weight: 1 }),
      visitor: () => ({ text: tx`${e.visitor?.name ?? 'A visitor'} is waiting for you`, weight: 1 }),
    }[e.kind]?.();
    return told || e.text ? { ...base, ...told, ...(e.text && { text: e.text }) } : null;
  }
  const lineIcon = l => icon(l.kind === 'wish' && l.tone === 'bad' ? 'broken' : ICONS[l.icon] ? l.icon : LINE_ICONS[l.kind] ?? (l.tone === 'bad' ? 'alert' : l.tone === 'good' ? 'check' : 'dot'));
  // Amounts already named in the words are not said twice.
  const amounts = l => [l.money && !/\$/.test(l.text) ? h('span', { class: `reward ${tone(l.money)}` }, signedCash(l.money)) : null, l.love && !/%/.test(l.text) ? h('span', { class: `reward ${tone(l.love)}` }, icon(l.love < 0 ? 'broken' : 'heart'), signedLove(l.love)) : null];
  const goThere = l => { const land = LANDS.find(o => o.name === (l.land?.name ?? l.land)); return land && land !== LANDS[0] && h('button', { type: 'button', class: 'link', onclick: () => { ui.closeToast(); foldNote(); ui.panel?.dialog.shut(); onVisit?.(land); } }, 'Look'); };
  const lineItem = (l, more) => h('li', { class: `line line-${l.tone ?? 'plain'}` }, lineIcon(l), h('span', {}, l.text, more && l.detail && `: ${tr(l.detail).toLowerCase()}`, amounts(l), l.watch && h('button', { type: 'button', class: 'link', onclick: () => { ui.closeToast(); foldNote(); ui.panel?.dialog.shut(); l.watch(); } }, 'Watch'), more && goThere(l)));
  const dayLine = r => h('p', { class: 'day-line' }, icon('coin'), h('b', { class: tone(r.money) }, signedCash(r.money)), icon('heart'), h('b', { class: tone(r.love) }, signedLove(r.love)));

  // The journal is a convenience like the sound setting, so it lives in browser storage beside the save, not in it.
  const JOURNAL = 'kingdom-of-love-journal', KEPT = 20;
  let journal = [];
  if (!town) try { const kept = JSON.parse(localStorage.getItem(JOURNAL)); if (Array.isArray(kept)) journal = kept.filter(r => r && Number.isFinite(r.day) && Array.isArray(r.lines)); } catch { /* private window or damaged */ }
  const keepJournal = () => { if (!town) try { localStorage.setItem(JOURNAL, JSON.stringify(journal)); } catch { /* private window */ } };
  const clearJournal = () => { journal = []; keepJournal(); journalButton.classList.remove('calls'); };

  ui.wonLines = []; let note = null, noteTimer = 0;
  // What the report tells under another name; anything else an event says is told only once by its words.
  const TOLD = { settled: 'ship', cruise: 'ship', storm: 'storm', expired: 'wish', season: 'season', visitor: 'visitor', lost: 'lost', raided: 'battle', invaded: 'battle', defended: 'battle' };
  /** After a night: exactly one quiet note, or the card of a new rank with the same lines in it, or the page that ends a year. Everything goes into the journal. */
  function showReport(report, events = []) {
    const told = report.lines ?? [], lines = [...told, ...events.filter(e => !['won', 'wonders', 'lost', 'left'].includes(e.kind) && !told.some(l => l.kind === (TOLD[e.kind] ?? e.kind) || l.text === e.text)).map(lineOf).filter(Boolean)].sort((a, b) => (b.weight ?? 1) - (a.weight ?? 1));
    foldNote(); ui.closeToast();
    journal = [{ day: report.day, season: report.season?.name ?? report.season, money: report.money, love: report.love, population: report.population, lines: lines.map(({ kind, text, tone, weight, money, love, land, detail, watch }) => ({ kind, text, tone, weight, money, love, land: land?.name ?? land, detail, watch })) }, // to watch a battle again is not kept with the journal
      ...journal.filter(r => r.day < report.day)].slice(0, KEPT);
    keepJournal();
    if (lines.some(l => l.tone === 'bad' && (l.weight ?? 1) >= 2)) journalButton.classList.add('calls');
    const rank = events.find(e => e.kind === 'rank');
    if (events.some(e => ['won', 'wonders'].includes(e.kind))) { ui.wonLines = lines.slice(0, 3); return; }
    if (events.some(e => e.kind === 'lost')) return; // the end screen tells it
    // Small everyday things are for the journal, and a visitor who just came already has a chip of their own.
    const news = lines.filter(l => ((l.weight ?? 1) > 1 || l.kind === 'wish') && l.kind !== 'rank' && !(l.kind === 'visitor' && ui.lastGame?.visitor && l.text.includes(tr(ui.lastGame.visitor.name))));
    if (report.past) return rest.showYear(ui.lastGame, report.past, report.picture, () => rank && ui.showRankCard(rank, news.slice(0, 3), report)); // the rest is in the journal
    if (rank) return ui.showRankCard(rank, news.slice(0, 3), report);
    const left = news.length - 3, hint = guide.hint(ui.lastGame, ['love', 'workers', 'autumn', 'bonus']);
    note = h('section', { class: `note ${report.newSeason ? 'note-season' : ''}`, 'aria-label': tx`Morning of day ${dayNo(report.day)}` },
      h('div', { class: 'note-head' }, h('b', {}, report.newSeason && ui.lastGame?.season ? tx`${ui.lastGame.season.name} begins` : 'Good morning'), iconButton('note-close', 'Put it in the journal', 'close', () => foldNote(true))),
      report.scene && h('img', { class: 'battle-still', src: report.scene.src, alt: report.scene.text }), dayLine(report), news.length > 0 && h('ul', { class: 'lines' }, news.slice(0, 3).map(l => lineItem(l))),
      left > 0 && h('button', { type: 'button', class: 'link', onclick: () => showJournal() }, tx`${left} more in the journal`), hint);
    noteSpot.append(note);
    waitThen(note, 6500 + Math.min(3, news.length) * 1500 + (hint ? 6000 : 0), () => foldNote());
  }
  /** Calls done after a while. Reading time does not run out under the pointer or with focus inside. */
  function waitThen(box, time, done) {
    const start = t => { clearTimeout(noteTimer); noteTimer = setTimeout(() => box.isConnected && done(), t); };
    start(time);
    for (const e of ['pointerenter', 'focusin']) box.addEventListener(e, () => clearTimeout(noteTimer));
    for (const e of ['pointerleave', 'focusout']) box.addEventListener(e, () => start(1800));
  }
  /** The note shrinks towards the journal button, so it is clear where it went. */
  function foldNote(byHand) {
    if (!note) return;
    const old = note, a = old.getBoundingClientRect(), to = compact.matches ? menuButton : journalButton, b = to.getBoundingClientRect(), had = old.contains(document.activeElement); note = null;
    clearTimeout(noteTimer);
    if (had) to.focus({ preventScroll: true });
    if (calm() || !old.animate || !a.width || !b.width) return old.remove();
    old.inert = true;
    const path = `translate(${b.x + b.width / 2 - a.x - a.width / 2}px, ${b.y + b.height / 2 - a.y - a.height / 2}px) scale(.12)`;
    const gone = old.animate([{ transform: 'none', opacity: 1 }, { transform: path, opacity: 0.2 }], { duration: byHand ? 260 : 420, easing: 'cubic-bezier(.5, 0, .8, .6)', fill: 'forwards' });
    gone.onfinish = gone.oncancel = () => old.remove();
  }
  function showJournal() {
    foldNote(true); journalButton.classList.remove('calls');
    openPanel({ title: 'Journal', cls: 'dialog-journal', render: () => journal.length ? h('ol', { class: 'journal' }, journal.map(r => h('li', {},
      h('div', { class: 'journal-head' }, h('b', {}, tx`Day ${dayNo(r.day)}`), dayLine(r), r.population ? h('span', { class: 'reward' }, icon('people'), `${sign(r.population)}${num(r.population)}`) : null),
      r.lines.length ? h('ul', { class: 'lines' }, r.lines.map(l => lineItem(r === journal[0] ? l : { ...l, watch: null }, true))) : h('p', { class: 'hint' }, 'A quiet day.')))) : h('p', { class: 'describe' }, 'Nothing written yet. Every morning adds a page.') });
  }
  Object.assign(ui, { lineOf, lineIcon, amounts, goThere, lineItem, dayLine, clearJournal, showReport, foldNote, showJournal });
}
