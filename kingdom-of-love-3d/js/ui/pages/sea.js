// The pages of the sea: ships, voyages and islands.
import { tr, tx } from '../../language/lang.js';
import { ISLANDS, LANDS, VOYAGES, landAt } from '../../rules/game.js';
import { codeOf, startNow } from '../../rules/land/lands.js';
import { visited } from '../../saves/visit.js';
import { button, h, iconButton, people, rankFor, toggle } from '../dom.js';
import { createIsland } from './island.js';
import { createSea } from './islands.js';
import { createStorm } from './stormwatch.js';

/** Ships and islands. */
export function addSea(ui) {
  const { islandView, onBuyIsland, onMakeLand, onStorm, onClock, onMap, onSail, onRepeat, onVisit, compact, meter, row, entry, text, why, pair, offer,
    openDialog, openPanel, pageLink, order, orderButton, reign, old, inDays, oddsWord } = ui;
  // ---------- sea: ships and islands ----------
  /** start: 'storm' for the page of Stormwatch, 'land' for the islands that can be had. */
  function showSea(game, start = 'home') {
    openPanel({ start: start === 'storm' ? 'storm' : 'home', tab: start, pages: {
      home: { title: 'The sea', tabs: (game, nav) => { const free = freeIslands(game); return [{ id: 'ships', label: 'Ships', calls: !visited && storm.calls(game), render: () => [!visited && storm.link(game, nav), shipsPart(game)] },
        !visited && (free.length > 0 || game.seaOffers) && { id: 'land', label: 'New land', render: () => [sea.part(game), landPart(game, free, nav)] }, { id: 'mine', label: 'Your islands', render: () => islandsPart(game, nav) }]; } },
      island: island.page,
      storm: { title: 'Stormwatch', back: 'home', tabs: storm.tabs },
    } });
  }
  const sea = createSea({ openDialog, islandView, order, why: reason => why(reason), onBuy: onBuyIsland, onMake: () => { ui.panel?.dialog.shut(); ui.menu?.dismiss(); onMakeLand?.(); } });
  const visit = (land, name = land.name) => iconButton('look', tx`Look at ${name}`, 'search', () => { ui.panel?.dialog.shut(); ui.menu?.dismiss(); onVisit?.(land); });
  const storm = createStorm({ openDialog, order, orderButton, entry, why, row, pair, meter, oddsWord, inDays, visit, pageLink, onStorm, onClock });
  const island = createIsland({ row, onGo: l => { ui.panel?.dialog.shut(); ui.menu?.dismiss(); onVisit?.(l); }, isHere: l => ui.landInView === l });
  /** What there is to know about a land, from its name on the map or the sign over it: its page, or where a tap on it from close up leads as well. On a visit only the old kingdom has another one. */
  function showIsland(l) {
    const game = ui.lastGame;
    if (!game) return;
    if (l.old) return ui.old.showOld(game);
    if (!visited && l.rival && !game.lands.includes(l.name)) return ui.showRivals(game, l.rival);
    if (!visited && l.kind === 'storm' && !game.storm?.won) return showSea(game, 'storm');
    openPanel({ start: 'island', param: l.name, pages: { island: { ...island.page, back: undefined } } });
  }
  const shipsText = game => game.ships ? tx`${game.ships} ${game.ships === 1 ? 'ship' : 'ships'}, ${Math.max(0, game.freeShips)} free. Every settled island keeps one busy.`
    : game.unlocked('Harbour') ? 'Build a harbour at the edge of your land to send out ships.' : tx`Reach the rank ${rankFor('Harbour').name} to build a harbour and send out ships.`;
  /** A list of offers. A reason that holds for all of them is said once, above. row(o, reason) draws one. */
  const offers = (title, list, row) => {
    const same = list.length > 1 && list.every(o => o.reason && o.reason === list[0].reason) && list[0].reason;
    return list.length > 0 && h('section', {}, h('h3', {}, title), same && why(same), h('ul', { class: 'sea-list' }, list.map(o => row(o, same ? '' : o.reason))));
  };
  function shipsPart(game) {
    const back = v => v.kind === 'journey' ? reign.journeyBack(game, v) : `${tr(v.kind === 'settle' ? 'They arrive' : 'Back')} ${tr(inDays(Math.max(1, v.until - game.day)))}`;
    return [h('p', { class: 'describe' }, shipsText(game)),
      game.voyages.length > 0 && h('section', {}, h('h3', {}, 'At sea'), h('ul', { class: 'sea-list' }, game.voyages.map((v, i) => entry(v.kind === 'settle' ? tx`Settlers to ${v.land}` : VOYAGES[v.kind].name, text(back(v)),
        VOYAGES[v.kind].repeats && toggle(`again-${i}`, 'Sail again', v.again, on => onRepeat?.(v, on)))))),
      game.ships > 0 && offers('Send a ship', ['trade', ...(game.old ? ['friends'] : []), 'far', 'cruise', 'journey'].map(kind => ({ ...game.voyageOffer(kind), kind })), (o, reason) =>
        entry(VOYAGES[o.kind].name, [text(VOYAGES[o.kind].text), offer(o), why(reason)], orderButton(`send-${o.kind}`, 'Send', () => onSail?.(o.kind), { disabled: !!o.reason }), o.reason ? 'blocked' : ''))];
  }
  const freeIslands = game => ISLANDS.filter(l => l.kind !== 'storm' && !game.isSettled(l));
  const landPart = (game, free, nav) => offers('Islands nearby', free.map(l => ({ ...game.voyageOffer('settle', l), l })), (o, reason) =>
    h('li', { class: o.reason ? 'blocked' : '' }, h('div', {}, island.link(game, nav, o.l, o.l.text), offer(o), why(reason)), h('div', { class: 'sea-buttons' }, visit(o.l), orderButton(`settle-${o.l.name}`, 'Settle', () => onSail?.('settle', o.l), { disabled: !!o.reason }))));
  function islandsPart(game, nav) {
    const mine = LANDS.filter(l => ISLANDS.includes(l) ? game.isSettled(l) : l.rival && game.lands.includes(l.name) && game.figures.some(f => landAt(f.x, f.y) === l)), start = startNow();
    return [compact.matches && button('btn-plain', 'Map of all islands', () => { ui.panel?.dialog.shut(); onMap(); }, 'map'), h('ul', { class: 'sea-list own-islands' }, [LANDS[0], ...mine].map(l => h('li', {}, island.link(game, nav, l, people(game.peopleOn(l))), visit(l))), old.entryFor(game, entry)),
      start?.id === 'random' && h('p', { class: 'hint' }, tx`Map code: ${codeOf(start.seed)}`)];
  }
  Object.assign(ui, { showSea, showIsland, sea, visit });
}
