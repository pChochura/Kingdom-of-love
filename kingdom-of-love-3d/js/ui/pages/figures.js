// What the player reads about a building or a plant: its card, the ways it can go, and what is lost with it.
import { tr, tx } from '../../language/lang.js';
import { LANDS, SEASONS, TYPES, landAt, perkOf } from '../../rules/game.js';
import { VIEW, kindOf, placesFor, soilAt, woodQuality } from '../../rules/kingdom.js';
import { FINDS } from '../../rules/land/finds.js';
import { calmOf } from '../../rules/mega.js';
import { groupOf as needOf } from '../../rules/needs.js';
import { FAR, cash, dec, h, icon, maxLevel, nameOf, num, ownedOf, people, percent, rankFor, reachOf, signedCash, signedLove, tiles, tone } from '../dom.js';
import { createMega } from './mega.js';
import { NEED_ICONS } from '../board/needs.js';

/** What the player reads about a building or a plant, and is asked about it. */
export function addFigures(ui) {
  const { onStage, onGames, onBall, onUndo, onSave, meter, row, figureHead, openDialog, priceAt } = ui;
  const mega = createMega({ openDialog, row, figureHead, onStage, onGames, onBall });
  const levelText = f => TYPES[f.type].mega ? mega.stateOf(f) : TYPES[f.type].noLevels ? 'Has no levels' : tx`Level ${f.level} of ${maxLevel(f.type)}`;
  const lifeMeter = (game, f) => { const m = meter('meter-leaf', 'Life'), max = game.maxLife(f); m.set(f.life / max, tx`${dec(f.life)} of ${max}`); m.el.classList.toggle('low', f.life / max <= 0.34); return m.el; };

  /** Every perk of a type: what it has, and what still waits at which level. */
  function perkList(type, level, path, choosing) {
    const all = TYPES[type].cost.map((_, i) => ({ at: i + 1, text: perkOf(type, i + 1, path, choosing) })).filter(p => p.text);
    return all.length > 0 && [h('h3', {}, 'What its levels unlock'), h('ul', { class: 'perks' }, all.map(p => h('li', { class: p.at <= level ? 'done' : '' }, icon(p.at <= level ? 'check' : 'lock'), h('span', {}, h('b', {}, tx`Level ${p.at}: `), p.text, h('span', { class: 'sr' }, p.at <= level ? ' (reached)' : ' (still to come)')))))];
  }
  /** What holds a figure back at the moment, in a few words; '' when nothing does. */
  function limitOf(game, f, info = game.upgradeInfo(f)) {
    const t = TYPES[f.type];
    if (t.maxLife && f.life <= 1 && !game.watered(f) && !game.wearOf(f)) return 'Drying out: needs water or a gardener';
    if (game.slowed(f)) return tx`Workers here: ${game.crewOf(f)} of ${game.jobsOf(f)}`;
    if (t.money && !game.production(f).money) return 'Earns nothing here yet';
    return info.cost !== undefined && info.reason && !info.poor ? info.reason : '';
  }

  /** Who gets goods over good roads, and what from. */
  const SUPPLIES = { Sawmill: 'trees', Mill: 'wheat fields', Farm: 'wheat fields and pastures', Carpenter: 'sawmills', Weaver: 'farms', ShepherdHut: 'farms', Glassworks: 'sawmills' };
  const TRUFFLES = { Farm: 'Its pigs find them under walnut trees.', Walnut: 'Pigs of a farm nearby find them here.' };
  /** Whether a card says how truffles are found: a farm keeps quiet about it until there are walnut trees. */
  const trufflesFor = (game, type) => TRUFFLES[type] && (type === 'Walnut' || game.unlocked('Walnut'));
  /** The season in which a flower starts or stops blooming next; undefined when it never does. */
  function bloomTurn(game, f, now) {
    const { day } = game;
    try { for (let i = 1; i < SEASONS.length; i++) { game.day += game.season.days; if (Boolean(game.bloomMask(f.x, f.y)) !== now) return game.season.name.toLowerCase(); } return ''; } finally { game.day = day; } // only a look ahead
  }
  /** Why a field is no taller, or what the night will do to it; '' when it is as tall as wheat gets. */
  function fieldWords(game, f) {
    const { level, mill, pond, seed, sprayed } = game.fieldOf(f), most = maxLevel(f.type), winter = game.seasonOf(f).id === 'winter';
    if (f.level >= most && (winter || level >= most)) return '';
    if (winter) return tr('Nothing grows in winter.');
    if (level > f.level) return tx`Nothing. Tonight it grows to level ${level}.`;
    if (level < f.level) return tx`Tonight it falls to level ${level}: the water, the mill or the farm it had is gone.`;
    const water = !pond ? game.unlocked('Pond') ? 'Needs water from a pond. A well only keeps it alive.' : 'Needs water from a pond. You can build one as a Town.' : sprayed ? 'Needs a real pond. A sprinkler counts as the smallest one.' : 'Needs a bigger pond.';
    const best = mill ? tx`Needs a better mill. Your best is level ${mill}.` : tr('Needs a mill.');
    return [pond + 1 >= mill && best, pond + 1 <= mill && tr(water), !seed && game.unlocked('Farm') && tr('A level 3 farm nearby adds one level.')].filter(Boolean).join(' ');
  }
  /** What only some figures have to say about themselves: [{ icon, label, value, hint, cls }]. A hint says how to get more. What is still locked is not mentioned. */
  function notesOf(game, f) {
    if (TYPES[f.type].mega) return mega.notesOf(game, f);
    const { type } = f, out = [], add = (icon, label, value, hint, cls = '') => out.push({ icon, label, value, hint, cls }), { used, most, near } = game.deliveryRoom(f);
    if (SUPPLIES[type] && (most || game.unlocked('PavedRoad'))) {
      const what = SUPPLIES[type], more = used === most && most < 8 && game.unlocked('Stable') ? tr(most > 3 ? 'A better stable on its road brings more.' : 'A stable on its road brings more.') : '';
      const got = type === 'Sawmill' ? used === 1 ? tr('Brings wood from one tree further away.') : tx`Brings wood from ${used} trees further away.` : used === 1 ? tr('Brings goods from one place further away.') : tx`Brings goods from ${used} places further away.`;
      add('crate', 'Deliveries', '', !most ? tx`A paved road beside it brings goods from ${what} further away.` : used ? [got, more].filter(Boolean).join(' ')
        : near ? 'Everything its road leads to is around it already, and that needs no road.' : tx`Its road leads to no ${what} yet. It is enough to touch the edge of some.`, most ? '' : 'later');
    }
    const group = game.hasBars && game.makes(f) && needOf(TYPES[type].good);
    if (group) add(NEED_ICONS[group.id], 'Adds to', group.name, '', 'brief');
    if (type === 'DigSite') add('search', 'Finds', tx`${game.finds.length} of ${FINDS.length}`, game.finds.length < FINDS.length ? tx`The chance for tonight is ${percent(game.findChance(f) * game.filled(f))}.` : 'Everything is found.');
    if (type === 'Museum') add('star', 'On show', tx`${game.finds.length} of ${FINDS.length}`, game.finds.length ? game.finds.length < FINDS.length ? 'Every new find raises more love.' : 'Everything is found.' : 'A dig site has to find something first.');
    if (type === 'Bank' && game.debt) add('coin', 'Loan', cash(game.debt.owed), tx`The bank takes ${cash(game.debt.night)} a night. It has to stay until the loan is paid back.`);
    if (type === 'IceCellar') { const { larder, larderRoom } = game; add('crate', 'In the ice', tx`${larder} of ${larderRoom}`, larder >= larderRoom ? 'It is full.' : 'Every night the food goes in that homes and deals leave.'); }
    if (type === 'House' && (game.isCosy(f) || game.coldHomes.has(f) && game.ownSeason(soilAt(f.x, f.y)))) { const cosy = game.isCosy(f); add('winter', cosy ? 'Cosy' : 'Chilly', cosy ? signedLove(f.level * VIEW) : '', cosy ? 'Its stove is warm. Where it is always winter, that is worth love.' : 'The kingdom has no timber for its stove. People here cost more love.'); }
    if (type === 'Wheat') { const why = fieldWords(game, f); if (why) add('up', 'What holds it back', '', why, 'field'); }
    if (woodQuality(type) > 1) add('leaf', 'Wood', `×${woodQuality(type)}`, 'Sawmills earn that much more from it than from a plain tree.', 'brief');
    if (TYPES[type].perennial) { const now = Boolean(game.bloomMask(f.x, f.y)), turn = bloomTurn(game, f, now); add('spring', 'Flowers', !turn ? now ? 'In bloom all year' : 'Resting all year' : now ? tx`In bloom until ${turn}` : tx`Resting until ${turn}`, now ? 'Bees find food here.' : 'It never dies of the cold. Bees find nothing here until then.', 'brief'); }
    const wear = game.wearOf(f);
    if (wear) {
      const n = wear.by.length, wheat = type === 'Wheat';
      const how = n > 1 ? wheat ? tx`Mills take ${n} lives a night from the weakest wheat.` : tx`Sawmills take ${n} lives a night from the weakest tree.` : wheat ? tr('The mill takes one life a night from the weakest wheat.') : tr('The sawmill takes one life a night from the weakest tree.');
      add('alert', 'Loses life', '', `${how} ${wear.days > 1 ? tx`It withers in ${wear.days} days.` : tr('It withers tonight.')}`);
    }
    if (type === 'Farm') {
      const { sheep, pigs, digging } = game.flockOf(f);
      add('people', 'Animals', [sheep && `${sheep} sheep`, pigs && `${pigs} ${pigs === 1 ? 'pig' : 'pigs'}`].filter(Boolean).join(', ') || 'None yet', '');
      if (pigs && game.unlocked('Walnut')) add('truffle', 'Truffles', !digging ? '' : pigs > 1 ? tx`${digging} of ${pigs} pigs digging` : 'Its pig is digging', digging ? digging < pigs ? 'Another walnut tree nearby gives the others a place to dig.' : '' : 'Plant a walnut tree nearby and the pigs will find truffles.', 'truffles');
    }
    if (type === 'Walnut') { const digs = game.pigsAt(f.x, f.y); add('truffle', 'Truffles', digs > 1 ? tx`${digs} pigs dig here` : digs ? 'A pig digs here' : '', digs ? '' : 'Build a farm with pigs nearby and they will find truffles here.', 'truffles'); }
    return out;
  }

  function showInfo(game, f, exists = true) {
    const t = TYPES[f.type], facts = [], cap = game.capacity(f), lifeMax = t.maxLife?.(f) ?? 0, rank = rankFor(f.type), limit = exists && limitOf(game, f);
    if (exists) {
      const p = game.production(f), money = Math.round(p.money * game.incomeFactor);
      if (p.money) facts.push(row('coin', 'Money a day', signedCash(money), game.mood.income !== 1 && tx`×${game.mood.income} while people are ${game.mood.name.toLowerCase()}`, tone(money)));
      if (p.love) facts.push(row('heart', f.type === 'Road' ? 'Love a day, whole road' : 'Love a day', signedLove(p.love), null, tone(p.love)));
    } else if (t.mega) facts.push(...mega.factsOf(f.type)); else {
      const { price, land } = priceAt(game, f.type), sea = LANDS.some(l => l.shape && game.isOpen(l)), owned = sea ? game.figures.filter(o => kindOf(o) === f.type && (landAt(o.x, o.y).shape ? landAt(o.x, o.y) : null) === land).length : ownedOf(game, f.type);
      facts.push(row('coin', 'Cost', price ? cash(price) : 'Free', price > t.cost[0] && (sea ? tx`${land?.name ?? 'Home and the islands around it'}: you own ${owned} there. Each one makes the next dearer there; the first cost ${cash(t.cost[0])}.` : tx`You own ${owned}. Each one makes the next dearer; the first cost ${cash(t.cost[0])}.`)), !t.keepsake && row('heart', 'Love when built', signedLove(t.love), null, tone(t.love)));
      if (!game.unlocked(f.type)) facts.push(rank ? row('lock', 'Unlocks at', rank.name, tx`${rank.population} people`) : row('lock', 'Unlocks when you', tx`settle ${placesFor(f.type)[0]}`));
    }
    if (exists) for (const n of notesOf(game, f)) if (n.cls !== 'told') facts.push(row(n.icon, n.label, n.value || h('span', { class: 'fact-hint' }, n.hint), n.value && n.hint, n.cls));
    else if (woodQuality(f.type) > 1) facts.push(row('leaf', 'Wood', `×${woodQuality(f.type)}`, 'Sawmills earn that much more from it than from a plain tree.'));
    if (!exists && trufflesFor(game, f.type)) facts.push(row('truffle', 'Truffles', h('span', { class: 'fact-hint' }, TRUFFLES[f.type]), null, 'truffles'));
    const jobs = game.jobsOf(f), reach = reachOf(f);
    if (jobs) facts.push(row('tools', 'Work here', people(jobs), !exists ? 'They come from anywhere in the kingdom' : game.filled(f) === 1 ? 'Every job is filled' : game.deserted(f) && game.slowed(f) ? 'Nobody is here, so it makes nothing' : game.slowed(f) ? tx`Only ${game.crewOf(f)} here, so it makes less` : tx`Only ${game.crewOf(f)} here, but it brings as much love`));
    if (reach || FAR[t.via]) facts.push(row('reach', 'Reach', reach ? tiles(reach) : FAR[t.via], reach ? FAR[t.via] ?? 'In every direction' : null));
    if (t.good && (f.type !== 'Farm' || exists && game.makes(f))) facts.push(row('crate', 'Goods', t.good, 'For markets, ships and deals'));
    if (!exists && game.hasBars && t.good && needOf(t.good)) facts.push(row(NEED_ICONS[needOf(t.good).id], 'Adds to', needOf(t.good).name, f.type === 'Farm' && 'With pigs that dig for truffles'));
    if (cap) facts.push(row('people', 'Live here', people(cap), exists && calmOf(game).has(game.landOf(f)) ? 'Thanks to the great treehouse they feel less crowded' : tx`They use up ${dec(cap * game.drainEach)}% love a day`));
    if (lifeMax) facts.push(exists
      ? row('leaf', 'Life', tx`${dec(f.life)} of ${lifeMax}`, game.watered(f) ? !game.wearOf(f) ? 'Cared for, so it does not age' : f.type === 'Wheat' ? 'Cared for, but the mill still wears it down' : 'Cared for, but the sawmill still wears it down' : 'Ages without a well, a pond or a gardener')
      : row('leaf', 'Life', String(lifeMax), tx`Lives ${lifeMax * 5} days without water`));
    openDialog({
      title: nameOf(f), cls: 'dialog-info',
      body: h('div', { class: 'dialog-body' }, figureHead(kindOf(f), exists || !t.mega ? levelText(f) : 'Four stages', exists && lifeMax > 0 && lifeMeter(game, f)), limit && h('p', { class: 'limit' }, icon('alert'), limit), h('p', { class: 'describe' }, TYPES[kindOf(f)].describe(f)), facts.length > 0 && h('dl', { class: 'facts' }, facts), perkList(f.type, exists ? f.level : 0, f.path, game.choosing), exists && f.type === 'Museum' && ui.sea.finds(game)),
    });
  }

  /** Money for the next level is saved up without a question, and a second time not any more. The menu of the building says so, and the line under the money. */
  const savesFor = (game, f) => game.goal?.kind === 'upgrade' && game.goal.x === f.x && game.goal.y === f.y;
  const toggleSaving = f => onSave?.(savesFor(ui.lastGame, f) ? null : { figure: f });
  const gainText = (money, love) => [Math.round(money) && `${signedCash(money)}`, Math.abs(love) >= 0.05 && tx`${signedLove(love)} love`].filter(Boolean).join(tr(' and '));
  /** What a building becomes at level 4: two ways, one tap. */
  function showChoice(game, f, onChoose) {
    const raise = f.level === 3, name = nameOf(f).toLowerCase(), cost = raise && game.upgradeInfo(f).cost;
    const dialog = openDialog({
      title: tx`What should this ${name} become?`, cls: 'dialog-choice', body: h('div', { class: 'dialog-body' },
        figureHead(kindOf(f), raise ? h('span', { class: 'level-step' }, 'Level 3', icon('arrow'), h('span', { class: 'sr' }, ' to '), 'Level 4') : levelText(f), raise && h('p', { class: 'price' }, icon('coin'), cash(cost))),
        h('div', { class: 'ways' }, game.choices(f).map((c, i) => { const gain = gainText(c.money, c.love);
          return h('button', { type: 'button', class: 'answer way', autofocus: i === 0, onclick: () => { dialog.shut(); onChoose(c.id); } }, h('b', {}, c.name), h('span', {}, c.text), h('strong', {}, gain ? tx`${gain} a day here now` : raise ? 'No more a day here yet' : 'As it is now')); })),
        ui.guide.hint(game, ['choice']) || h('p', { class: 'hint' }, 'It stays that way for good. You can undo it until the day ends.')),
      actions: [{ label: 'Decide later', cls: 'btn-plain' }],
    });
  }

  /** One building goes without a question, because it can be taken back. Only the end of the kingdom is worth asking about. */
  function showDestroy(game, f, onConfirm) {
    const back = game.destroyInfo(f);
    if (!back) return;
    if (onUndo && game.love + back.love > 0 && !TYPES[f.type].mega) { // that is too much to lose by one tap
      onConfirm?.();
      if (!game.figures.includes(f)) ui.showUndo(TYPES[f.type].keepsake ? tx`${nameOf(f)} taken back` : TYPES[f.type].digs ? tx`${nameOf(f)} dug out` : tx`${nameOf(f)} destroyed`);
      return;
    }
    const facts = [row('coin', 'You get back', cash(back.money), null, tone(back.money))];
    if (back.love) facts.push(row('heart', 'Love', signedLove(back.love), null, tone(back.love)));
    if (back.capacity) facts.push(row('people', 'People who leave', num(back.capacity), null, 'loss'));
    openDialog({
      title: tx`Destroy this ${nameOf(f).toLowerCase()}?`, cls: 'dialog-destroy',
      body: h('div', { class: 'dialog-body' }, figureHead(kindOf(f), levelText(f)), h('dl', { class: 'facts' }, facts), TYPES[f.type].mega && h('p', { class: 'hint' }, 'That is half of what you paid. The goods are gone.'), game.love + back.love <= 0 && h('p', { class: 'reason' }, 'This uses up the last of the love and ends your kingdom.')),
      actions: [{ label: 'Keep it', cls: 'btn-plain', focus: true }, { label: 'Destroy', cls: 'btn-rose', icon: 'destroy', run: onConfirm }],
    });
  }
  Object.assign(ui, { mega, lifeMeter, limitOf, TRUFFLES, trufflesFor, notesOf, showInfo, savesFor, toggleSaving, gainText, showChoice, showDestroy });
}
