// The build menu: the whole screen, by kind or by search.
import { tr, tx } from '../../language/lang.js';
import { BUILDABLE, TYPES } from '../../rules/game.js';
import { KEEPSAKES } from '../../rules/reign.js';
import { BETTER_ROADS, allowed, button, cash, h, icon, iconButton, nameOf, nounOf, ownedOf, people, plain, setText, signedLove, tone, unlockText } from '../dom.js';

/** The build menu: the whole screen, by kind or by search. */
export function addBuild(ui) {
  const { landHere, onSave, thumb, bump, openDialog, flat, tabList, priceAt, mega, TRUFFLES, trufflesFor, showInfo } = ui;
  // ---------- build menu: the whole screen, by kind or by search ----------
  ui.build = null;
  const KINDS = [['Structure', 'Buildings'], ['Animal', 'Animals'], ['Plant', 'Plants'], ['Shore', 'Shore'], ['Island', 'Islands'], ['Landmark', 'Landmarks'], ['Mega', 'Mega structures'], ['Defence', 'Defence'], ['Keepsake', 'Keepsakes']];
  // Whoever looks for wool or cheese finds everything about animals in one place.
  const ANIMALS = ['Farm', 'Pasture', 'ShepherdHut', 'Weaver', 'Stable', 'Apiary'];
  const groupOf = type => ANIMALS.includes(type) ? 'Animal' : TYPES[type].category;
  // These stand side by side, where the first of them has its place by its cost.
  const FAMILIES = [['Road', ...BETTER_ROADS], ['Tree', 'Conifer', 'Cherry', 'Walnut'], ['Clover', 'Wildflowers', 'Heather'], ['Well', 'Pond', 'Canal', 'Sprinkler'], ['Farm', 'Pasture', 'ShepherdHut', 'Weaver', 'Stable']];
  const inOrder = types => types.map(type => { const family = FAMILIES.find(f => f.includes(type)) ?? [type]; return { type, at: TYPES[family[0]].cost[0], by: family[0], i: family.indexOf(type) }; })
    .sort((a, b) => a.at - b.at || a.by.localeCompare(b.by) || a.i - b.i).map(o => o.type);
  /** More words that people look for. Where the words of a card say it already, nothing is needed here. */
  const ALSO = {
    Road: 'path street transport', PavedRoad: 'transport deliveries goods street', CartRoad: 'transport deliveries goods cart street', Stable: 'horse horses transport deliveries cart animals', Tree: 'wood timber forest', Conifer: 'wood timber forest spruce', Cherry: 'wood timber fruit blossom', Walnut: 'wood timber nuts truffles pigs',
    Nursery: 'wood timber forest', Sawmill: 'wood timber boards', Carpenter: 'wood timber furniture', Clover: 'flowers bees honey', Wildflowers: 'flowers bees honey meadow', Heather: 'flowers bees honey', Apiary: 'bees honey flowers', Farm: 'sheep pigs animals wool ham',
    Well: 'water', Pond: 'water', Canal: 'water irrigation', Sprinkler: 'water irrigation sprinkle', Pasture: 'sheep pigs animals grass meadow', Weaver: 'sheep wool cloth', ShepherdHut: 'sheep milk cheese animals',
    Bathhouse: 'hot springs water bath', TeaGarden: 'hot springs tea', BotanicalGarden: 'hot springs flowers plants glass', Treehouse: 'old forest home house', InstrumentMaker: 'old forest music violin festival', GreatTreehouse: 'old forest home house',
    Glassworks: 'glass sand volcano timber', Forge: 'iron smith volcano', DigSite: 'finds ruins museum old', Museum: 'finds ruins old',
    Bank: 'money loan borrow credit interest', IceCellar: 'food snow winter store stock', SledgeRun: 'snow winter love', IcePalace: 'snow winter ball dance glass',
    StormPalace: 'queen castle festival ball games plaza pearls glass',
  };
  /** land: where the player wants to build, when a tile says so. What cannot stand there says why on its card. */
  function openBuild(game, { onPick, onClose, land } = {}) {
    closeBuild(); ui.hidePlacing(); ui.hideFigureMenu(); ui.hideAgain();
    let shown = game, locked = false; // whether what is still locked is shown too
    const cards = [...inOrder(BUILDABLE.filter(type => allowed(game, type))), ...KEEPSAKES.filter(type => game.unlocked(type))].map(type => {
      const t = TYPES[type], about = tr(t.describe({ type, level: 1 })), room = t.cap?.[0] ?? 0, work = t.jobs?.[0] ?? 0, folk = room ? tx`${people(room)} can live here.` : work ? tx`Workers it needs: ${work}.` : '', cost = h('span', { class: 'cost' }), note = h('span', { class: 'card-note' }), owned = h('span', { class: 'card-owned' });
      const badge = t.mega ? mega.cardNote(type) : trufflesFor(game, type) && h('span', { class: 'card-truffles' }, icon('truffle'), h('span', {}, h('b', {}, 'Truffles'), ' ', h('span', {}, TRUFFLES[type])));
      const pick = h('button', { type: 'button', class: 'card-pick', onclick: () => {
        if (pick.getAttribute('aria-disabled') === 'true') return bump(note);
        closeBuild(); onPick?.(type);
      } }, thumb(type), h('span', { class: 'card-name' }, nameOf(type)), h('span', { class: 'card-about' }, about.split(/(?<=\.)\s/)[0]),
        h('span', { class: 'card-row' }, cost, t.love !== 0 && h('span', { class: `card-love ${tone(t.love)}` }, icon(t.love < 0 ? 'broken' : 'heart'), signedLove(t.love)), folk && h('span', { class: 'card-folk' }, icon(room ? 'people' : 'tools'), room ? `+${room}` : String(work))), badge, note, owned);
      const save = h('button', { type: 'button', class: 'card-save', onclick: () => { const { land: on } = priceAt(shown, type, land); onSave?.(save.getAttribute('aria-pressed') === 'true' ? null : { type, land: on?.name }); } });
      const group = groupOf(type), kind = KINDS.find(([id]) => id === group)[1];
      return { type, pick, cost, note, owned, about, folk, category: group, name: ` ${plain(`${tr(nameOf(type))} ${tr(nounOf(type, true))}`)}`, words: ` ${plain(`${tr(kind)} ${type === 'Farm' ? '' : tr(t.good ?? '')} ${tr(ALSO[type] ?? '')} ${badge && !t.mega ? tr('Truffles') : ''} ${/(earns?|zarabia\S*) \$/i.test(about) ? tr('Money') : ''} ${about}`)}`,
        save, el: h('li', { class: 'card' }, pick, save, iconButton('card-info', tx`About ${nounOf(type, true)}`, 'info', () => showInfo(shown, { type, level: 1 }, false))) };
    });
    const update = g => {
      shown = g; setText(purse, cash(Math.floor(g.money)));
      const at = land === undefined ? landHere() : land; whose.hidden = !at?.shape; setText(whose, at?.shape ? tx`Prices on ${at.name}` : '');
      const wanted = Math.max(0, g.jobs + g.soldiers - g.population);
      setText(hands, wanted ? tx`${wanted} missing` : tx`${g.idle} free`); hands.classList.toggle('bad', wanted > 0); hands.title = tr(wanted ? 'Workers missing. Build or raise houses.' : 'People without a job or a uniform');
      for (const c of cards) {
        const { price, low } = priceAt(g, c.type, land), count = ownedOf(g, c.type), dearer = price > TYPES[c.type].cost[0], open = g.unlocked(c.type), short = low.price && low.price - g.money, unfit = open && land ? g.unfit(c.type, land) : '', state = !open ? 'locked' : unfit ? 'unfit' : short > 0 ? 'poor' : 'ready';
        const saving = g.goal?.kind === 'build' && g.goal.type === c.type;
        c.open = open; c.el.className = `card ${state}`;
        c.save.hidden = state !== 'poor'; setText(c.save, saving ? 'Saving for this' : 'Save up'); c.save.setAttribute('aria-pressed', String(saving)); c.save.setAttribute('aria-label', tx`${saving ? 'Stop saving up' : 'Save up'} for ${nounOf(c.type)}`);
        c.cost.replaceChildren(icon(open ? 'coin' : 'lock'), tr(price ? cash(price) : 'Free'));
        const waits = TYPES[c.type].keepsake ? g.waiting(c.type) : 0;
        c.owned.hidden = !(waits > 1 || !waits && count); setText(c.owned, waits ? tx`${waits} to place` : tx`${count} owned`);
        c.pick.title = dearer ? tx`The first cost ${cash(TYPES[c.type].cost[0])}. Every copy makes the next one dearer.` : '';
        c.cost.classList.toggle('dearer', dearer);
        setText(c.note, !open ? unlockText(c.type) : unfit ? unfit : short > 0 ? tx`${cash(Math.ceil(price - g.money))} short` : price && price > g.money ? tx`${low.land?.name ?? 'Home'}: ${cash(low.price)}` : '');
        c.pick.setAttribute('aria-disabled', String(state !== 'ready'));
        c.pick.setAttribute('aria-label', tx`${nameOf(c.type)}, costs ${cash(price)}, ${count ? tx`${count} owned, ` : ''}${signedLove(TYPES[c.type].love)} love. ${!open ? `${unlockText(c.type)}.` : unfit ? unfit : price && price > g.money ? tx`You need ${cash(Math.ceil(price - g.money))} more.` : ''} ${c.folk} ${c.about}`);
      }
    };
    const whose = h('p', { class: 'hint build-land' }), purse = h('b'), hands = h('span', { class: 'purse-hands' }), said = h('p', { class: 'sr', role: 'status' }), list = h('div', { class: 'build-list', id: 'build-cards', role: 'tabpanel', 'aria-label': 'What you can build' });
    const grid = found => h('ul', { class: 'cards' }, found.map(c => c.el));
    update(game);
    const kinds = KINDS.filter(([id]) => cards.some(c => c.open && c.category === id)), waiting = cards.filter(c => !c.open);
    /** Every word has to start a word of the card. Cards that match by name come first. */
    const find = query => {
      const words = plain(query).split(' '), all = text => words.every(w => text.includes(` ${w}`));
      const named = cards.filter(c => all(c.name));
      return [...named, ...cards.filter(c => !named.includes(c) && all(c.name + c.words))];
    };
    const search = h('input', { type: 'search', class: 'build-search', placeholder: 'Search', 'aria-label': 'Search for something to build', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search' });
    const wipe = iconButton('search-clear', 'Clear the search', 'close', () => { clear(); search.focus(); }, { hidden: true });
    const render = kind => {
      const query = search.value.trim(), searching = plain(query) !== '';
      wipe.hidden = !search.value;
      if (searching) {
        // Who asks for something by name wants to know when it will come, so what is locked is told apart instead of left out.
        const found = find(query), now = found.filter(c => c.open), later = found.filter(c => !c.open);
        setText(said, tx`${now.length} found${later.length ? tx`, ${later.length} still locked` : ''}`);
        if (found.length) list.replaceChildren(...flat([now.length > 0 && grid(now), later.length > 0 && h('section', {}, h('h3', {}, 'Still locked'), grid(later))]));
        else list.replaceChildren(h('div', { class: 'build-none' }, h('p', {}, tx`Nothing matches “${query}”.`), button('btn-wood', 'Show everything', () => { clear(); search.focus(); })));
      } else {
        setText(said, '');
        list.replaceChildren(...kinds.filter(([id]) => kind === 'all' || id === kind).map(([id, label]) => h('section', {}, h('h3', {}, label), grid(cards.filter(c => c.open && c.category === id)))));
        if (waiting.length) list.append(h('div', { class: 'build-locked' }, button('btn-plain', locked ? 'Hide what is still locked' : tx`Show ${waiting.length} still locked`, () => { const top = list.scrollTop; locked = !locked; render(kind); list.scrollTop = top; list.querySelector('.build-locked .btn').focus({ preventScroll: true }); }, 'lock', { 'aria-expanded': String(locked) })), ...locked ? [grid(waiting)] : []);
      }
      list.prepend(whose); list.scrollTop = 0;
    };
    // A search looks through everything, so picking a kind ends it.
    const { box: tablist, select } = tabList('Kind of building', [['all', 'All'], ...kinds].map(([id, label]) => ({ id, label })), 'build-cards', id => { search.value = ''; openBuild.kind = id; render(id); });
    const clear = () => select(openBuild.kind);
    search.addEventListener('input', () => {
      if (search.value && openBuild.kind !== 'all') { const typed = search.value; select('all'); search.value = typed; }
      render(openBuild.kind);
    });
    search.addEventListener('keydown', e => {
      if (e.isComposing) return;
      if (e.key === 'Escape' && search.value) { e.preventDefault(); clear(); }
      if (e.key === 'Enter' && plain(search.value)) { e.preventDefault(); list.querySelector('.card-pick')?.click(); }
    });
    const self = { update, dialog: openDialog({ title: 'Build', cls: 'dialog-build', onDismiss: () => { ui.build = null; onClose?.(); },
      body: [h('p', { class: 'build-purse' }, icon('coin'), h('span', { class: 'sr' }, 'You have '), purse, icon('people'), hands), h('div', { class: 'build-search-box' }, icon('search'), search, wipe), tablist, said, list] }) };
    ui.build = self;
    select(kinds.some(([id]) => id === openBuild.kind) ? openBuild.kind : 'all');
    // With a keyboard you can type at once; on a touch screen this would bring up the keys over half the menu.
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) search.focus();
  }
  function closeBuild() { if (!ui.build) return; const { dialog } = ui.build; ui.build = null; dialog.shut(); }
  Object.assign(ui, { openBuild, closeBuild });
}
