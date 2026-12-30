// Everything on top of the 3D world: HUD, build menu, figure menu, dialogs, the note of the morning. Plain DOM, no game logic.
import { RANKS, MOODS, TYPES, BUILDABLE, ISLANDS, LANDS, VOYAGES, DEEDS, DIFFICULTIES, SEASONS, SEASON_DAYS, CHORES, landAt, perkOf } from './game.js';
import { kindOf, woodQuality, placesFor, noMoney, VIEW, labelOf, missingOf } from './kingdom.js';
import { RIVALS, CREW } from './rivals.js';
import { PORTS } from './ports.js';
import { tx, tr, language, LANGUAGES } from './lang.js';
import { WEATHER, SEVERITY_NAMES, EFFECTS } from './weather.js';
import { createWatch } from './watch.js';
import { createKeys } from './keys.js';
import { createCommerce } from './commerce.js';
import { createBattleUI } from './battle-ui.js';
import { createRest } from './rest.js';
import { list as shelved, keeps, playing, nameFrom } from './shelf.js';
import { visited } from './visit.js';
import { town, album } from './town.js';
import { createDaily } from './daily-ui.js';
import { showShare, linkBox, typed, factsOf } from './share.js';
import { showStarts } from './starts.js';
import { createFair } from './fair.js';
import { createAccount } from './account.js';
import { onOnline } from './online.js';
import { STARTS, startNow, codeOf } from './lands.js';
import { createReign } from './reign-ui.js';
import { createWonders } from './wonders-ui.js';
import { createTaxes } from './tax-ui.js';
import { createBank } from './bank-ui.js';
import { lendsOf } from './bank.js';
import { createOld } from './old-ui.js';
import { createSea } from './sea-ui.js';
import { createStorm } from './storm-ui.js';
import { createGuide } from './guide-ui.js';
import { createNeeds, NEED_ICONS } from './needs-ui.js';
import { groupOf as needOf } from './needs.js';
import { createPeople } from './people-ui.js';
import { calmOf } from './mega.js';
import { createMega, guestRow } from './mega-ui.js';
import { KEEPSAKES } from './reign.js';
import { DAYS } from './daily.js';
import { FINDS } from './finds.js';
import { plain, line, ICONS, h, icon, button, iconButton, setText, calm, clamp, num, cash, sign, signedCash, dec, signedLove, tone, people, days, lovePercent, nameOf, nounOf, ownedOf, BETTER_ROADS, mayFight, allowed, reachOf, FAR, tiles, percent, wishText, rewardParts, rankFor, unlockText, maxLevel } from './dom.js';

/** landHere(): the island of the open sea in view, or null: prices there count for themselves. */
export function createUI({ thumbnails = new Map(), viewOf, islandView, landHere = () => null, onBuyIsland, onMakeLand, onStorm, onClock, onNextDay, onHome, onMap, onToggleSound, onToggleAmbience, onToggleSaver, onTogglePops, onToggleBattles, onSelect, onLink, onShare, onPhoto, onVisitFair, onOpenOnline, onLeave, hasOwn, onBring, isKept, onLanguage, onMenu, onRest, onWake, onOpen, onBuild, onSail, onRepeat, onVisit, onNew, onContinue, onChores, onVisitorAnswer, onFestival, onStage, onGames, onBall, onTrain, onDismiss, onRival, onUndo, onQuick, onFly, onReplant, onUpgrade, onSave, onGoal, onAdvice, onRoyal, onProject, onBorrow, onPayOff, onRetire, onGuide, onTown, onStampGift, onTownAgain }) {
  const loading = document.getElementById('loading');
  if (loading) { document.querySelector('meta[name=theme-color]').content = '#d99a4e'; loading.removeAttribute('id'); loading.addEventListener('animationend', e => { if (e.target === loading) loading.remove(); }); loading.classList.add('done'); }
  const root = h('div', { id: 'ui' });
  document.body.append(root);

  const thumb = (type, cls = '') => {
    const src = thumbnails.get(type);
    return src ? h('img', { class: `thumb ${cls}`, src, alt: '', draggable: 'false' }) : h('span', { class: `thumb thumb-empty ${cls}` }, icon('heart'));
  };
  const meter = (cls, label) => {
    const fill = h('i'), el = h('div', { class: `meter ${cls}`, role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100 }, fill);
    return { el, set(share, text) { const p = clamp(share * 100, 0, 100); fill.style.width = p + '%'; fill.hidden = p === 0; el.setAttribute('aria-valuenow', Math.round(p)); if (text) el.setAttribute('aria-valuetext', tr(text)); } };
  };
  const bump = el => el.animate?.(calm() ? [{ opacity: 0.4 }, { opacity: 1 }] : [{ transform: 'scale(1)' }, { transform: 'scale(1.22)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.5,.5,1)' });

  // ---------- HUD ----------
  const el = {
    rank: h('span', { class: 'rank-name' }), day: h('span', { class: 'day' }), season: h('span', { class: 'season-name' }),
    money: h('b', { class: 'value' }), moneyDay: h('span', { class: 'delta' }),
    pop: h('b', { class: 'value' }), popNext: h('span', { class: 'delta pop-next' }), popGoal: h('span', { class: 'delta pop-goal' }),
    love: h('b', { class: 'value' }), loveDay: h('span', { class: 'delta' }), mood: h('span', { class: 'mood' }),
    wishText: h('b', { class: 'wish-text' }), wishCount: h('span', { class: 'wish-count' }), wishDays: h('span', { class: 'wish-days' }), wishReward: h('span', { class: 'wish-reward' }),
  };
  const popBar = meter('meter-plum', 'People until the next rank'), loveBar = meter('meter-rose', 'Love'), wishBar = meter('meter-leaf', 'Wish');
  const goalTick = h('span', { class: 'goal-tick' });
  const loveStop = h('span', { class: 'love-stop', hidden: true }); // what hunger keeps out of reach
  loveBar.el.append(loveStop, goalTick);
  const perDay = () => h('span', { class: 'per-day' }, ' a day');
  const goalItems = Array.from({ length: 6 }, () => ({ mark: h('span', { class: 'mark' }), text: h('span') }));
  const goals = h('ul', { class: 'goals', 'aria-label': 'Needed for the next rank', hidden: true }, goalItems.map(g => (g.el = h('li', {}, g.mark, g.text))));
  const rankButton = h('button', { type: 'button', class: 'rank-btn', title: 'Ranks and moods', onclick: () => lastGame && showRanks(lastGame) }, el.rank, icon('info', 'rank-info'));
  const seasonIcon = icon('spring');
  const seasonButton = h('button', { type: 'button', class: 'season', onclick: () => lastGame && showSeasons(lastGame) }, seasonIcon, el.season, el.day);
  const weatherIcon = icon('w-fair'), weatherName = h('span', { class: 'weather-name' }), weatherNext = h('span', { class: 'day weather-next' });
  const weatherButton = h('button', { type: 'button', class: 'season weather', hidden: true, onclick: () => lastGame && showForecast(lastGame) }, weatherIcon, weatherName, weatherNext);
  const shortHands = h('p', { class: 'short-hands', hidden: true }), missing = h('p', { class: 'short-hands', hidden: true }), owed = h('p', { class: 'short-hands', hidden: true }), hunger = h('p', { class: 'short-hands', hidden: true });
  const wishNote = h('section', { class: 'wish', 'aria-label': 'Wish of the people', hidden: true },
    h('div', { class: 'wish-head' }, h('span', { class: 'wish-label' }, 'The people wish'), el.wishDays),
    el.wishText, h('div', { class: 'wish-row' }, wishBar.el, el.wishCount), el.wishReward);
  const goalText = h('span'), goalState = h('small');
  const goalLine = h('div', { class: 'saving', hidden: true }, h('button', { type: 'button', class: 'saving-go', title: 'Go there', onclick: () => onGoal?.() }, icon('coin'), h('span', {}, goalText, goalState)), iconButton('saving-stop', 'Stop saving for this', 'close', () => onSave?.(null)));
  const wonders = createWonders({ thumb, pageLink: (...a) => pageLink(...a), orderButton: (...a) => orderButton(...a), royalWish: game => reign.onBoard(game), onOpen: id => lastGame && showKingdom(lastGame, id), onFollow: type => onFollow?.(type), onGo: goToWonder });
  /** To what has to be done next for a wonder: its building site, a place for it, or the ships that find an island. */
  function goToWonder({ type, state, figure, land, by }) {
    if (!figure && !land) return showSea(lastGame, state === 'secret' && lastGame.storm ? 'storm' : 'land');
    panel?.dialog.shut(); menu?.dismiss();
    if (figure) return onAdvice?.({ kind: 'visit', figure });
    onVisit?.(land); if (!by) onQuick?.(type);
  }
  // On a small screen the board is one thin strip, so that the city has the room. A tap on it shows the rest: rank, season, goals and wish.
  const moreButton = h('button', { type: 'button', class: 'hud-more', 'aria-label': 'Goals, season and wish', 'aria-expanded': 'false', onclick: () => openBoard(!root.classList.contains('board-open')) });
  const openBoard = on => { if (!on) needBars.fold(); root.classList.toggle('board-open', on); moreButton.setAttribute('aria-expanded', String(on)); };
  const needBars = createNeeds({ closed: () => compact.matches && !root.classList.contains('board-open'), onOpen: () => openBoard(true) });
  const hudBoard = h('section', { class: 'hud board', 'aria-label': 'Your kingdom' },
    h('div', { class: 'hud-head' }, rankButton), seasonButton, weatherButton,
    h('div', { class: 'paper hud-stats' },
      h('div', { class: 'stat stat-money' }, icon('coin', 'stat-icon'), h('span', { class: 'sr' }, 'Money'), el.money, h('span', { class: 'sub' }, el.moneyDay, perDay())),
      h('div', { class: 'stat stat-people' }, icon('people', 'stat-icon'), h('span', { class: 'sr' }, 'People'), el.pop, h('span', { class: 'sub' }, el.popNext, el.popGoal), popBar.el),
      h('div', { class: 'stat stat-love' }, icon('heart', 'stat-icon'), h('span', { class: 'sr' }, 'Love'), el.love, h('span', { class: 'sub' }, el.mood, h('span', { class: 'love-day' }, el.loveDay, perDay())), loveBar.el),
      goals, owed, missing, hunger, shortHands, wonders.line, goalLine, moreButton), needBars.el);
  const goalsCount = h('span', { class: 'tool-count' });
  const kingdomButton = visited ? iconButton('tool kingdom-btn', 'About this kingdom', 'flag', () => showVisited(lastGame)) : iconButton('tool kingdom-btn', 'Your kingdom: goals, people and goods', 'flag', () => lastGame && showKingdom(lastGame));
  kingdomButton.append(h('span', { class: 'tool-name' }, visited ? 'About this kingdom' : town ? 'Your town' : 'Your kingdom'), visited ? '' : goalsCount);
  const kingdomsButton = iconButton('tool kingdoms-btn', 'Neighbours: the kingdoms across the sea', 'crown', () => lastGame && showRivals(lastGame));
  const seaButton = iconButton('tool', 'Sea: ships and islands', 'ship', () => lastGame && showSea(lastGame));
  const mapButton = iconButton('tool map-btn', 'Map of all islands', 'map', () => onMap(), { 'aria-pressed': 'false' });
  const journalButton = iconButton('tool journal-btn', 'Journal', 'book', () => showJournal());
  const watch = createWatch({ root, thumb, openPanel, onFly, onHome, onOpen: openTrouble, onUpgrade });
  watch.listButton.classList.add('list-btn');
  const menuButton = iconButton('tool menu-tool', 'Menu', 'menu', () => showMenu());
  const tools = h('div', { class: 'tools' }, visited ? [kingdomButton, mapButton, watch.listButton, menuButton] : [watch.button, kingdomButton, journalButton, !town && kingdomsButton, seaButton, mapButton, watch.listButton, menuButton]);
  const daily = createDaily({ thumb, meter, openDialog, onPlay: () => onTown?.(), onClaim: () => onStampGift?.(), onLeave: () => onLeave?.(), onAgain: () => onTownAgain?.() });
  const hud = h('div', { class: 'top' }, hudBoard, wishNote, town && daily.note, tools);
  const nextButton = button('btn-rose btn-big next-day', 'Next day', () => onNextDay?.(), 'moon');
  const nextMark = icon('alert', 'next-mark');
  nextButton.append(nextMark);
  const undoButton = iconButton('tool undo-btn', 'Undo', 'undo', () => onUndo?.(), { hidden: true });
  const quick = h('div', { class: 'quick', role: 'group', 'aria-label': 'Build again', hidden: true });
  const again = h('div', { class: 'again', hidden: true });
  const adviceButton = button('btn-wood advice-btn', 'What next?', () => lastGame && showAdvice(), 'bulb', { title: 'What to do next', 'aria-label': 'What next?' });
  // On a visit: whose kingdom this is, and the way home.
  const host = h('b'), leaveWords = hasOwn ? 'Back to my kingdom' : 'Play yourself';
  const actions = visited ? h('div', { class: 'actions' }, h('p', { class: 'visit-sign' }, h('span', {}, 'You are visiting'), host), button('btn-rose btn-big', leaveWords, () => onLeave(), 'home')) : h('div', { class: 'actions' }, again, h('div', { class: 'quick-row' }, adviceButton, quick, undoButton), onBuild && button('btn-wood btn-big', 'Build', () => onBuild(), 'hammer'), nextButton);
  // Everything that waits for the player without calling: decisions as chips, and the note of the morning.
  const chips = h('div', { class: 'chips' }), noteSpot = h('div', { class: 'note-spot', role: 'status' }), guideSpot = h('div', { class: 'guide-spot', role: 'status' });
  const side = h('aside', { class: 'side', 'aria-label': 'News' }, chips, guideSpot, noteSpot);
  const tips = h('div', { class: 'tips', 'aria-hidden': 'true' });
  const toasts = h('div', { class: 'toasts', role: 'status' });
  const mapNames = h('div', { class: 'map-names' });
  const pops = h('div', { class: 'pops', 'aria-hidden': 'true', hidden: true }); // see pops.js; the bell and the list of buildings say the same to those who cannot see it
  root.append(mapNames, pops, tips, hud, side, actions, toasts);

  let lastGame = null, seen = null, soundOn = true, ambienceOn = true;
  new ResizeObserver(() => root.style.setProperty('--hud-bottom', hud.offsetHeight + hud.offsetTop + 'px')).observe(hud);
  let actionsTop = 92; // how much of the bottom the buttons take: the figure menu stays above them
  new ResizeObserver(() => { if (actions.offsetHeight) root.style.setProperty('--actions', (actionsTop = actions.offsetHeight + 34) + 'px'); }).observe(actions);
  const compact = matchMedia('(max-width: 899px), (max-height: 480px)');

  /** The number of a day as the player counts: a town of the day begins with 1, whatever its calendar says. */
  const dayNo = day => town && lastGame ? day - lastGame.first + 1 : day;
  function refresh(game) {
    lastGame = game;
    if (town) { daily.refresh(game); setText(nextButton.querySelector('.icon + span'), `${tr(game.townDay === DAYS ? 'Finish' : 'Next day')} ${game.townDay}/${DAYS}`); }
    const next = RANKS[game.rank + 1], final = next && next.love !== undefined, tonight = game.loveTonight, pop = game.population, love = lovePercent(game.love), mood = game.mood, season = game.season;
    const values = { money: game.money < (compact.matches ? 1e6 : 1e7) ? cash(game.money) : '$' + (Math.floor(game.money / 1e4) / 100).toFixed(2) + 'M', moneyDay: signedCash(game.comingIn), pop: num(pop), love: love + '%', loveDay: signedLove(tonight), mood: mood.name, day: tx`Day ${dayNo(game.day)}`, rank: game.title };
    for (const [key, value] of Object.entries(values)) {
      setText(el[key], value);
      if (seen && seen[key] !== value && key !== 'day') bump(el[key]);
    }
    seen = values;
    if (seasonButton.dataset.season !== season.id) { seasonButton.dataset.season = season.id; seasonIcon.innerHTML = ICONS[season.id]; }
    setText(el.season, `${tr(season.name)} ${game.seasonDay}/${season.days}`);
    seasonButton.title = tx`Day ${game.seasonDay} of ${season.days} of ${season.name.toLowerCase()}. ${season.text}`;
    seasonButton.setAttribute('aria-label', tx`Day ${dayNo(game.day)}. ${seasonButton.title}`);
    showWeather(game);
    el.moneyDay.className = `delta ${tone(game.comingIn)}`;
    el.money.classList.toggle('loss', game.money < 0);
    const debt = taxes.owed(game); owed.hidden = !debt; if (debt) setText(owed, debt);
    el.loveDay.className = `delta ${tone(tonight)}`;
    // The night takes less than what is missing: say how much is missing, as that decides how fast love fades.
    missing.hidden = tonight >= 0 || game.loveChange <= game.loveProduction;
    if (!missing.hidden) setText(missing, tx`${Math.round(missingOf(game.loveProduction, game.drain) * 100)}% of the love your people need is missing. ${Math.round(-tonight * 10) / 10}% fades tonight.`);
    const { ceiling } = game; hunger.hidden = ceiling >= 100; if (!hunger.hidden) setText(hunger, tx`Hunger stops love at ${Math.floor(ceiling)}%`);
    loveStop.hidden = ceiling >= 100; loveStop.style.left = ceiling + '%';
    if (!visited) needBars.refresh(game);
    setText(el.popNext, next ? final ? tx`Goal is ${next.population}` : tx`${next.name} at ${next.population}` : 'Highest rank');
    setText(el.popGoal, next && !town ? tx`of ${next.population}` : ''); // the strip on a phone has no room for a name
    popBar.el.hidden = !next;
    if (next) { const from = RANKS[game.rank].population; popBar.set((pop - from) / (next.population - from), tx`${pop} of ${next.population} people`); }
    loveBar.set(game.love / 100, `${love}%, ${tr(mood.name)}`);
    loveBar.el.classList.toggle('low', game.love < 20);
    loveBar.el.classList.toggle('with-goal', !!final);
    goals.hidden = !final;
    if (final) {
      goalTick.style.left = next.love + '%';
      const state = [[pop >= next.population, tx`${next.population} people`], [game.love >= next.love, tx`${next.love}% love`], [tonight >= 0, 'Love not falling'],
        next.islands && [game.settled.length >= next.islands, tx`${next.islands} islands`], next.rivals && [game.rivals.won >= next.rivals, next.rivals === 1 ? 'One rival won over' : tx`${next.rivals} rivals won over`], next.wedding && [game.wedding?.days >= game.wedding?.goal, 'Great Wedding']].filter(Boolean);
      goalItems.forEach((g, i) => {
        g.el.hidden = !state[i];
        if (!state[i]) return;
        const [done, text] = state[i];
        if (g.done !== done) { g.done = done; g.mark.innerHTML = ICONS[done ? 'check' : 'ring']; g.el.classList.toggle('done', done); }
        setText(g.text, text); g.el.setAttribute('aria-label', `${tr(text)}: ${tr(done ? 'done' : 'not yet')}`);
      });
    }
    const staffing = game.staffing;
    shortHands.hidden = staffing >= 1;
    if (staffing < 1) setText(shortHands, tx`Too few workers: ${percent(staffing)} of ${game.jobs} jobs filled`);
    setText(goalsCount, `${game.done.length}/${DEEDS.length}`);
    kingdomButton.classList.toggle('calls', reign.calls(game)); seaButton.classList.toggle('calls', game.freeShips > 0 || Boolean(game.storm?.asks || game.clockOffer?.ok)); kingdomsButton.classList.toggle('calls', game.rivals.threats.length > 0);
    wonders.update(game, !next && !visited);
    const { saving } = game;
    goalLine.hidden = !saving; goalLine.classList.toggle('ready', !!saving?.ready);
    if (saving) {
      setText(goalText, saving.text);
      setText(goalState, saving.ready ? 'You can pay for it now' : saving.reason || tx`${cash(saving.have)} of ${cash(saving.cost)}${saving.days ? tx`, about ${days(saving.days)}` : ''}`);
    }
    const wish = game.wish;
    wishNote.hidden = !wish;
    if (wish) {
      const count = wish.kind === 'build' ? wish.count ?? 1 : wish.target, progress = game.wishProgress(wish);
      const have = clamp(wish.kind === 'build' ? count - (wish.target - progress) : progress, 0, count), left = Math.max(0, wish.until - game.day);
      setText(el.wishText, wishText(wish));
      setText(el.wishCount, tx`${have} of ${count}${wish.kind === 'love' ? '%' : ''}`);
      setText(el.wishDays, left === 1 ? 'Last day' : tx`${days(left)} left`);
      el.wishDays.classList.toggle('loss', left <= 2);
      el.wishReward.replaceChildren(...rewardParts(wish));
      wishBar.set(have / count, el.wishCount.textContent);
    }
    if (visited) { wishNote.hidden = goalLine.hidden = missing.hidden = owed.hidden = hunger.hidden = true; host.replaceChildren(typed(nameOfHost(game))); } else updateChips(game);
    build?.update(game);
    updateQuick(game);
    updateTonight(game);
    guide.refresh(game);
    updateUndo(game);
    placing?.draw();
    if (menu) game.figures.includes(menu.figure) ? menu.update(game) : hideFigureMenu();
    panel?.update();
    watch.refresh(game);
  }
  /** What would be lost tonight: a small mark on the button. It tells, it never asks. */
  function updateTonight(game) {
    const lost = game.tonight ?? [], text = lost.map(l => tr(l.text).replace(/[^.!?]$/, '$&.')).join(' ');
    nextMark.hidden = !lost.length;
    nextButton.title = lost.length ? tx`Before you go on: ${text}` : '';
    nextButton.setAttribute('aria-label', lost.length ? tx`Next day. Before you go on: ${text}` : tr('Next day'));
  }
  const undoWords = (b, step) => { b.title = step ? tx`Undo: ${step.text}` : tr('Nothing to undo'); b.setAttribute('aria-label', b.title); };
  function updateUndo(game) {
    const step = game.undoable;
    if (!step && document.activeElement === undoButton) buildButton?.focus({ preventScroll: true });
    undoButton.hidden = !step; undoWords(undoButton, step);
    if (undoCard && undoCard.count !== step?.count) { if (showing === undoCard.box) closeToast(); undoCard = null; }
  }
  // The types built last wait beside the Build button. A convenience, so it lives in browser storage.
  const QUICK = 'kingdom-of-love-quick';
  const recall = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const remember = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window */ } };
  const keys = createKeys({ root, blocked: () => isModal() || Boolean(placing?.state.drawing), recall, remember }), KEYBOARD = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let recent = recall(QUICK);
  recent = Array.isArray(recent) ? recent.filter(t => BUILDABLE.includes(t)).slice(0, 5) : [];
  let quickKey = '';
  /** What the next copy costs where the player is, or else at home: { land, price }; low: { land, price } where it costs least. land: a tile's or null, when it is known. */
  function priceAt(game, type, land = landHere()) {
    const all = game.prices(type), low = all.reduce((a, b) => b.price < a.price ? b : a);
    return { ...(all.find(p => p.land === (land?.shape ? land : null)) ?? all.find(p => !p.land) ?? low), low };
  }
  function updateQuick(game) {
    const list = recent.filter(t => allowed(game, t) && game.unlocked(t)).map(type => { const { price, low } = priceAt(game, type); return { type, price, short: low.price && Math.ceil(low.price - game.money) }; });
    const key = JSON.stringify(list.map(q => [q.type, q.price, Math.max(0, q.short)]));
    if (key === quickKey) return;
    quickKey = key; quick.hidden = !list.length;
    quick.replaceChildren(...list.map(({ type, price, short }, i) => {
      const cost = h('span', { class: 'quick-cost' }, cash(price)), poor = short > 0;
      return keys.mark(h('button', { type: 'button', class: `quick-btn ${poor ? 'poor' : ''}`, title: poor ? tx`${nameOf(type)}: you need ${cash(short)} more` : tx`Build ${nounOf(type)}`, 'aria-disabled': String(poor),
        'aria-label': tx`Build ${nounOf(type)}, ${cash(price)}${poor ? tx`. You need ${cash(short)} more.` : ''}`, onclick: () => (poor ? bump(cost) : onQuick?.(type)) }, thumb(type), cost), String(i + 1));
    }));
  }
  /** Where a trouble can be dealt with, when it is not a building on the map. */
  function openTrouble(what) {
    ({ visitor: showVisitor, wish: showWish, army: showArmy, sea: showSea, storm: g => showSea(g, 'storm'), goal: () => onGoal?.(), people: g => showKingdom(g, 'people'), goods: g => showKingdom(g, 'goods') })[what]?.(lastGame);
  }
  function showWish(game) {
    const w = game.wish;
    if (!w) return;
    const left = w.until - game.day, build = w.kind === 'build';
    openDialog({ title: 'The people wish', cls: 'dialog-wish', body: h('div', { class: 'dialog-body' },
      h('p', { class: 'level' }, wishText(w)), h('p', { class: 'offer' }, rewardParts(w)),
      h('p', { class: 'hint' }, `${left <= 1 ? tr('This is the last day.') : tx`${days(left)} left.`} ${tr(build ? '' : w.kind === 'grow' ? 'New or bigger houses bring more people.' : 'Plants, ponds and churches near houses raise love.')}`)),
      actions: build ? [{ label: 'Later', cls: 'btn-plain' }, { label: tx`Build ${nounOf(w.type)}`, cls: 'btn-rose', icon: 'hammer', focus: true, run: () => onQuick?.(w.type) }] : [{ label: 'Close', focus: true }] });
  }
  /** Decisions that wait: a visitor, an attack on its way. They stay at the side until they are dealt with. */
  let chipsKey = '';
  function updateChips(game) {
    const list = [], v = game.visitor, threats = [...(game.rivals.threats)].sort((a, b) => a.until - b.until), t = threats[0];
    if (v) { const left = v.until - game.day; list.push({ icon: 'guest', short: left <= 1 ? 'Last day' : days(left), text: v.name, sub: left <= 1 ? 'Leaves tomorrow' : tx`Waits ${days(left)} for an answer`, run: () => showVisitor(lastGame) }); }
    if (t) list.push({ icon: 'shield', short: t.until - game.day <= 1 ? 'Tomorrow' : days(t.until - game.day), cls: 'chip-threat', text: threats.length > 1 ? tx`${threats.length} attacks on the way` : tx`${rivalName(t.rival)} is coming`, sub: t.kind === 'invade' ? tx`Invasion of ${t.land} ${inDays(t.until - game.day)}` : tx`Raid on ${t.land} ${inDays(t.until - game.day)}`, run: () => showArmy(lastGame) });
    const queen = game.storm?.threat;
    if (queen) list.push({ icon: 'shield', short: queen.until - game.day <= 1 ? 'Tomorrow' : days(queen.until - game.day), cls: 'chip-threat', text: 'The Storm Queen is coming', sub: tx`Attack on Stormwatch ${inDays(queen.until - game.day)}`, run: () => showSea(lastGame, 'storm') });
    const key = JSON.stringify(list);
    if (key === chipsKey) return;
    chipsKey = key;
    chips.replaceChildren(...list.map(c => h('button', { type: 'button', class: `chip ${c.cls ?? ''}`, 'aria-label': `${tr(c.text)}. ${tr(c.sub)}`, onclick: c.run }, icon(c.icon), h('b', { class: 'chip-short' }, c.short), h('span', { class: 'chip-long' }, h('b', {}, c.text), h('small', {}, c.sub)))));
  }
  const setBusy = busy => { nextButton.disabled = undoButton.disabled = busy; nextButton.classList.toggle('busy', busy); if (busy) { foldNote(); closeToast(); hideAgain(); } };
  const setSound = (on, ambience) => { soundOn = !!on; ambienceOn = !!ambience; panel?.update(); };
  let saverOn = false;
  const setSaver = on => { saverOn = on; panel?.update(); };
  let popsShown = 'all';
  const setPops = what => { popsShown = what; panel?.update(); };
  let battlesShown = true;
  const setBattles = on => { battlesShown = on; panel?.update(); };
  const POPS = { all: 'All', problems: 'Only problems', off: 'None' };
  /** Removes a panel; if focus was inside it, focus moves to the Build button instead of getting lost. */
  const buildButton = onBuild ? actions.children[2] : null;
  for (const [id, b] of Object.entries({ build: buildButton, next: nextButton, undo: undoButton, advice: adviceButton, kingdom: kingdomButton, rivals: kingdomsButton, sea: seaButton, map: mapButton, journal: journalButton, list: watch.listButton, troubles: watch.button, menu: menuButton })) keys.mark(b, id);
  const drop = box => { const had = box.contains(document.activeElement); box.remove(); layout(); if (had && !actions.hidden) buildButton?.focus({ preventScroll: true }); };
  const layout = () => { const bar = !!placing; actions.hidden = bar; root.classList.toggle('has-panel', bar); root.classList.toggle('has-menu', !!menu); if (bar || menu) openBoard(false); watch.hide(bar || isModal()); };

  // ---------- dialogs ----------
  const dialogs = new Set();
  /** Opens a modal. actions: [{ label, cls, icon, run, focus, disabled }]; every action closes first, then runs. onBack: does something else than closing on Escape and Back. */
  function openDialog({ title: heading, cls = '', body, actions: list = [], onDismiss, onBack, dismissible = true }) {
    const id = `dialog-${openDialog.n = (openDialog.n ?? 0) + 1}`;
    let acted = false;
    const close = run => { acted = true; dialogs.delete(dialog); dialog.close(); layout(); keepBack(); run?.(); };
    const buttons = list.map(a => button(a.cls ?? 'btn-wood', a.label, () => close(a.run), a.icon, { disabled: a.disabled, autofocus: a.focus }));
    const dialog = h('dialog', { class: `dialog board ${cls}`, 'aria-labelledby': id },
      dismissible && iconButton('dialog-close', 'Close', 'close', () => close(onDismiss)),
      h('div', { class: 'paper dialog-paper' },
        h('h2', { id, tabindex: -1 }, heading), body, buttons.length > 0 && h('div', { class: 'dialog-actions' }, buttons)));
    if (dismissible) {
      let downOutside = false;
      dialog.addEventListener('pointerdown', e => { downOutside = e.target === dialog && outside(dialog, e); });
      dialog.addEventListener('click', e => { if (downOutside && e.target === dialog && outside(dialog, e)) close(onDismiss); });
    } else {
      dialog.setAttribute('closedby', 'none');
      dialog.addEventListener('cancel', e => e.preventDefault());
    }
    if (onBack) { // the browser would shut the whole dialog
      dialog.setAttribute('closedby', 'none');
      dialog.addEventListener('cancel', e => { if (e.target === dialog) { e.preventDefault(); onBack(); } });
    }
    dialog.addEventListener('close', () => {
      // Browsers may force a dialog shut on a second Escape; one that needs an answer comes back.
      if (!acted && !dismissible) return dialog.showModal();
      dialogs.delete(dialog); dialog.remove();
      if (!acted) onDismiss?.();
      layout(); keepBack(); pumpToasts();
    });
    dialog.shut = () => close();
    dialog.back = onBack ?? (dismissible ? () => close(onDismiss) : null);
    dialogs.add(dialog); root.append(dialog); dialog.showModal(); layout(); keepBack();
    if (!list.some(a => a.focus && !a.disabled)) dialog.querySelector('h2').focus();
    dialog.querySelector('.paper').scrollTop = 0;
    return dialog;
  }
  const outside = (dialog, e) => { const r = dialog.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  const isModal = () => dialogs.size > 0 || !!title;

  // The Back button of the browser or phone takes away what was opened last. For that the history holds one step for every dialog and every page of a panel.
  const depth = () => [...dialogs].reduce((n, d) => n + (d === panel?.dialog ? panel.depth : 1), 0);
  let steps = history.state?.step ?? 0, queued = false, leaving = false; // steps: how many the history holds; after a refresh some may be left over
  function keepBack() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { // one dialog often closes just before the next one opens
      queued = false;
      if (leaving) return;
      const wanted = depth();
      try { while (steps < wanted) history.pushState({ step: ++steps }, ''); } catch { /* some browsers allow only so many in a minute */ }
      if (steps > wanted) { leaving = true; history.go(wanted - steps); }
    });
  }
  /** Runs something once the history has caught up with closed dialogs: a step back on its way would stop the page from loading anew. */
  const afterBack = (run, tries = 50) => queued || leaving && tries ? setTimeout(() => afterBack(run, tries - 1), 20) : run();
  addEventListener('popstate', e => {
    steps = e.state?.step ?? 0;
    if (!leaving) while (depth() > steps) {
      const open = [...dialogs], { back } = open.at(-1); if (!back) break; back();
      if (dialogs.size && !open.includes([...dialogs].at(-1))) break; // it led to the page before, and that is one step
    }
    leaving = false; keepBack();
  });
  keepBack();

  const rest = createRest({ root, openDialog, onRest, onWake, onOpen }), battle = createBattleUI({ root, openDialog });
  const row = (iconName, label, value, note, cls = '') => h('div', { class: 'fact' }, icon(iconName), h('dt', {}, label), h('dd', { class: cls }, value, note && h('small', {}, note)));
  const figureHead = (type, sub, extra) => h('div', { class: 'figure-head' }, h('div', { class: 'plinth' }, thumb(type)), h('div', { class: 'figure-sub' }, h('p', { class: 'level' }, sub), extra));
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
    return info.cost !== undefined && info.reason && !noMoney(info.reason) ? info.reason : '';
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
    if (type === 'House' && (game.isCosy(f) || game.coldHomes.has(f) && game.ownSeason(landAt(f.x, f.y)))) { const cosy = game.isCosy(f); add('winter', cosy ? 'Cosy' : 'Chilly', cosy ? signedLove(f.level * VIEW) : '', cosy ? 'Its stove is warm. Where it is always winter, that is worth love.' : 'The kingdom has no timber for its stove. People here cost more love.'); }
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
      body: h('div', { class: 'dialog-body' }, figureHead(kindOf(f), exists || !t.mega ? levelText(f) : 'Four stages', exists && lifeMax > 0 && lifeMeter(game, f)), limit && h('p', { class: 'limit' }, icon('alert'), limit), h('p', { class: 'describe' }, TYPES[kindOf(f)].describe(f)), facts.length > 0 && h('dl', { class: 'facts' }, facts), perkList(f.type, exists ? f.level : 0, f.path, game.choosing), exists && f.type === 'Museum' && sea.finds(game)),
    });
  }

  /** Money for the next level is saved up without a question, and a second time not any more. The menu of the building says so, and the line under the money. */
  const savesFor = (game, f) => game.goal?.kind === 'upgrade' && game.goal.x === f.x && game.goal.y === f.y;
  const toggleSaving = f => onSave?.(savesFor(lastGame, f) ? null : { figure: f });
  const gainText = (money, love) => [Math.round(money) && `${signedCash(money)}`, Math.abs(love) >= 0.05 && tx`${signedLove(love)} love`].filter(Boolean).join(tr(' and '));
  /** What a building becomes at level 4: two ways, one tap. */
  function showChoice(game, f, onChoose) {
    const raise = f.level === 3, name = nameOf(f).toLowerCase(), cost = raise && game.upgradeInfo(f).cost;
    const dialog = openDialog({
      title: tx`What should this ${name} become?`, cls: 'dialog-choice', body: h('div', { class: 'dialog-body' },
        figureHead(kindOf(f), raise ? h('span', { class: 'level-step' }, 'Level 3', icon('arrow'), h('span', { class: 'sr' }, ' to '), 'Level 4') : levelText(f), raise && h('p', { class: 'price' }, icon('coin'), cash(cost))),
        h('div', { class: 'ways' }, game.choices(f).map((c, i) => { const gain = gainText(c.money, c.love);
          return h('button', { type: 'button', class: 'answer way', autofocus: i === 0, onclick: () => { dialog.shut(); onChoose(c.id); } }, h('b', {}, c.name), h('span', {}, c.text), h('strong', {}, gain ? tx`${gain} a day here now` : raise ? 'No more a day here yet' : 'As it is now')); })),
        guide.hint(game, ['choice']) || h('p', { class: 'hint' }, 'It stays that way for good. You can undo it until the day ends.')),
      actions: [{ label: 'Decide later', cls: 'btn-plain' }],
    });
  }

  /** Three ideas with a reason. Working them out takes a moment, so the dialog opens first. */
  function showAdvice() {
    let ideas = null, search = null;
    openPanel({
      title: 'What next?', cls: 'dialog-advice', render: game => {
        if (!ideas) search = null; // something changed, so it looks again
        if (!ideas) return h('p', { class: 'describe' }, 'Looking around…');
        if (!ideas.length) return h('p', { class: 'describe' }, 'Nothing you could pay for soon would bring much. Press Next day and save up.');
        return [h('p', { class: 'hint' }, 'Good things to do now. Nothing is bought until you say so.'), h('ul', { class: 'ideas' }, ideas.map(i => {
          const saved = game.goal && game.goal.type === i.type && (i.figure ? game.goal.x === i.figure.x && game.goal.y === i.figure.y : game.goal.kind === 'build');
          return h('li', {}, thumb(i.type), h('div', {}, h('b', {}, i.kind === 'build' ? tx`Build ${nounOf(i.type)}` : i.kind === 'choose' ? tx`Decide about ${nounOf(i.type).replace(/^an? /, 'your ')}` : tx`Upgrade ${nounOf(i.type).replace(/^an? /, 'this ')} to level ${i.figure.level + 1}`),
            i.cost > 0 && h('span', { class: 'idea-cost' }, icon('coin'), cash(i.cost)), h('p', {}, i.reason), i.short > 0 && h('p', { class: 'why' }, tx`You need ${cash(i.short)} more.`)),
            h('div', { class: 'idea-do' }, button('btn-small btn-rose', 'Show me', () => { panel?.dialog.shut(); onAdvice?.(i); }), i.short > 0 && orderButton(`save-${i.type}`, saved ? 'Saving' : 'Save up', () => onSave?.(saved ? null : i), { cls: 'btn-plain' })));
        }))];
      },
    });
    const mine = panel;
    const look = () => {
      if (panel !== mine) return;
      search ??= lastGame.adviceInSteps();
      const until = performance.now() + 10; let step;
      do step = search.next(); while (!step.done && performance.now() < until);
      if (step.done) { ideas = step.value; mine.update(); } else setTimeout(look, 0);
    };
    setTimeout(look, 60);
  }

  /** One building goes without a question, because it can be taken back. Only the end of the kingdom is worth asking about. */
  function showDestroy(game, f, onConfirm) {
    const back = game.destroyInfo(f);
    if (!back) return;
    if (onUndo && game.love + back.love > 0 && !TYPES[f.type].mega) { // that is too much to lose by one tap
      onConfirm?.();
      if (!game.figures.includes(f)) showUndo(TYPES[f.type].keepsake ? tx`${nameOf(f)} taken back` : TYPES[f.type].digs ? tx`${nameOf(f)} dug out` : tx`${nameOf(f)} destroyed`);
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

  // ---------- panels: dialogs that stay open while orders are given ----------
  let panel = null;
  const flat = nodes => [nodes].flat(Infinity).filter(n => n !== null && n !== undefined && n !== false && n !== '');
  /** A row of tabs with the usual keys. items: [{ id, label }]. */
  function tabList(label, items, controls, onSelect) {
    const tabs = items.map(t => h('button', { type: 'button', role: 'tab', class: 'tab', 'aria-controls': controls, onclick: () => select(t.id) }, t.label));
    const select = id => {
      const now = Math.max(0, items.findIndex(t => t.id === id));
      tabs.forEach((b, i) => { b.setAttribute('aria-selected', String(i === now)); b.tabIndex = i === now ? 0 : -1; });
      // Only sideways: scrollIntoView could move the page.
      const b = tabs[now]; if (b.offsetWidth) box.scrollLeft = b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2;
      onSelect(items[now].id);
    };
    const box = h('div', { class: 'tabs', role: 'tablist', 'aria-label': label, onkeydown: e => {
      const now = tabs.indexOf(document.activeElement), to = { ArrowRight: now + 1, ArrowLeft: now - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (now < 0 || to === undefined) return;
      const i = (to + tabs.length) % tabs.length; tabs[i].focus(); select(items[i].id); e.preventDefault();
    } }, tabs);
    return { box, tabs, select };
  }
  /**
   * pages: { id: { title, back, render(game, nav, param) } }; back is the page above it. A panel with a single page only gives render.
   * Instead of render a page may have tabs(game, nav, param): [{ id, label, calls, render() }]. One tab alone is drawn without a row of tabs. tab: the one to start with.
   * Every page has an arrow back to the one before. render runs again after every change, and focus and scrolling stay where they were. Buttons are recognised by data-k.
   */
  function openPanel({ title, cls = '', render, pages = { home: { title, render } }, start = 'home', param, tab }) {
    panel?.dialog.shut();
    const content = h('div', { class: 'dialog-body', id: 'panel-page' }), said = h('p', { class: 'panel-said', role: 'status', hidden: true });
    let saidTimer = 0;
    const say = text => { clearTimeout(saidTimer); setText(said, text); said.hidden = !text; if (text) saidTimer = setTimeout(() => say(''), 4000 + text.length * 60); };
    const trail = []; // the open page and those behind it, with where they were left
    for (let id = start; id; id = pages[id].back) trail.unshift({ id, param });
    trail.at(-1).tab = tab;
    let strip = null, shape = ''; // the row of tabs, and what it was made for: it is only made anew when the tabs change, so that it keeps its focus
    const pick = id => { const at = trail.at(-1); if (at.tab === id) return; at.tab = id; say(''); draw(); paper.scrollTop = 0; };
    /** The row of tabs of a page; gives the tab that is open. */
    const drawTabs = (at, title) => {
      const tabs = flat(pages[at.id].tabs(lastGame, nav, at.param)), open = tabs.find(t => t.id === at.tab) ?? tabs[0], now = JSON.stringify([at.id, at.param, tabs.map(t => [t.id, t.label])]);
      at.tab = open?.id;
      if (now !== shape) { strip?.box.remove(); strip = tabs.length > 1 ? tabList(title, tabs, content.id, pick) : null; if (strip) head.append(strip.box); shape = now; }
      strip?.tabs.forEach((b, i) => b.classList.toggle('calls', Boolean(tabs[i].calls)));
      strip?.select(at.tab);
      return open;
    };
    const draw = () => {
      const at = trail.at(-1), { id, param } = at, page = pages[id];
      setText(heading, typeof page.title === 'function' ? page.title(param) : page.title);
      arrow.hidden = trail.length < 2;
      const open = page.tabs ? drawTabs(at, heading.textContent) : null;
      if (!page.tabs) { strip?.box.remove(); strip = null; shape = ''; }
      strip ? content.setAttribute('role', 'tabpanel') : content.removeAttribute('role');
      content.replaceChildren(...flat(page.tabs ? open?.render() : page.render(lastGame, nav, param)));
    };
    const keyed = key => key && content.querySelector(`[data-k="${CSS.escape(key)}"]`);
    const update = () => {
      const scroll = paper.scrollTop, focused = content.contains(document.activeElement) ? document.activeElement : null, key = focused?.dataset.k;
      draw(); paper.scrollTop = scroll;
      if (!focused) return;
      let to = keyed(key);
      if (to?.disabled) to = to.parentElement.querySelector('button:not(:disabled)');
      (to || heading).focus({ preventScroll: true });
    };
    const go = (id, param) => {
      Object.assign(trail.at(-1), { scroll: paper.scrollTop, key: content.contains(document.activeElement) && document.activeElement.dataset.k });
      trail.push({ id, param }); say(''); draw(); paper.scrollTop = 0; heading.focus({ preventScroll: true }); keepBack();
    };
    const back = () => {
      if (trail.length < 2) return self.dialog.shut();
      const left = trail.pop(), { scroll = 0, key = `go-${left.id}-${left.param ?? ''}` } = trail.at(-1);
      say(''); draw(); paper.scrollTop = scroll; (keyed(key) || heading).focus({ preventScroll: true }); keepBack();
    };
    const nav = { go, back, update, say };
    const self = { update, say, back, get depth() { return trail.length; }, dialog: openDialog({ title: title ?? '', cls: `dialog-panel ${Object.keys(pages).length > 1 || pages.home?.tabs ? 'paged' : ''} ${cls}`, body: content, onBack: back }) };
    const heading = self.dialog.querySelector('h2'), paper = self.dialog.querySelector('.paper'), arrow = iconButton('panel-back', 'Go back', 'arrow', back);
    const head = h('div', { class: 'panel-head' }, arrow); heading.before(head); head.append(heading); self.dialog.append(said);
    self.dialog.addEventListener('close', () => { clearTimeout(saidTimer); if (panel === self) panel = null; });
    panel = self;
    draw(); heading.focus();
  }
  /** The way to another page: an icon, its name and the one thing worth knowing now. */
  const pageLink = (nav, id, param, { mark, name, fact, bad, calls }) => h('li', {}, h('button', { type: 'button', class: `page-link ${calls ? 'calls' : ''}`, 'data-k': `go-${id}-${param ?? ''}`, onclick: e => { e.currentTarget.focus(); nav.go(id, param); } },
    h('span', { class: 'page-mark' }, mark), h('span', { class: 'page-words' }, h('b', {}, name), h('span', { class: bad ? 'loss' : '' }, fact)), icon('arrow', 'page-arrow')));
  /** Runs an order and shows what it changed. */
  const order = run => () => { run(); panel?.update(); };
  const orderButton = (key, label, run, { disabled, cls = 'btn-wood', icon: i, title: hint } = {}) => button(`btn-small ${cls}`, label, order(run), i, { disabled, 'data-k': key, title: hint });
  /** One row of a list: words on the left, what to do about it on the right. */
  const entry = (name, lines, side, cls = '') => h('li', { class: cls }, h('div', {}, h('b', {}, name), lines), side);
  const text = t => t && h('p', {}, t);
  const why = reason => reason && h('p', { class: 'why' }, reason);
  const blockedBy = o => o.reason || (o.ok === false ? 'Not possible now.' : '');
  /** What something takes and brings, in one line of small signs. */
  const pair = (name, ...words) => h('span', { class: 'pair' }, icon(name), words);
  const offer = o => h('p', { class: 'offer' }, o.days > 0 && pair('moon', days(o.days)), o.cost > 0 && pair('coin', tx`costs ${cash(o.cost)}`), o.money > 0 && pair('coin', h('b', { class: 'gain' }, signedCash(o.money))),
    o.love ? pair(o.love < 0 ? 'broken' : 'heart', h('b', { class: tone(o.love) }, signedLove(o.love))) : null, o.income > 0 && h('b', { class: 'gain' }, tx`×${dec(o.income)} money`),
    o.relation ? pair('hands', h('b', { class: tone(o.relation) }, tx`${sign(o.relation)}${dec(o.relation)} relation`)) : null, o.admiration ? pair('star', h('b', { class: tone(o.admiration) }, tx`${sign(o.admiration)}${dec(o.admiration)} admiration`)) : null);

  const guide = createGuide({ spot: guideSpot, buildButton, nextButton, openDialog, openPanel, pageLink, orderButton, onGuide });

  // ---------- your kingdom: goals, people, goods, army ----------
  const taxes = createTaxes({ row, thumb, pageLink, orderButton, onProject: () => onProject?.() });
  const bank = createBank({ row, entry, pageLink, orderButton, onBorrow: sum => onBorrow?.(sum), onPayOff: () => onPayOff?.() });
  const reign = createReign({ thumb, meter, pageLink, orderButton, project: taxes.project, onWish: id => onRoyal?.(id), onPlace: type => { panel?.dialog.shut(); onQuick?.(type); } });
  const fair = createFair({ openDialog, game: () => lastGame, onPhoto, onVisitFair }), account = createAccount({ openDialog, onOpen: onOpenOnline, onShelf: onOpen });
  onOnline(() => menuButton.classList.toggle('calls', account.calls()));
  if (visited?.card) { const flowers = fair.flowers(visited.card); actions.lastChild.before(flowers.el); actions.append(flowers.said); }
  const old = createOld({ openDialog, thumb, onPlace: type => { panel?.dialog.shut(); onHome?.(); onQuick?.(type); }, onSea: () => showSea(), onVisit: () => { panel?.dialog.shut(); menu?.dismiss(); onVisit?.(LANDS.find(l => l.old)); } });
  /** Every step can be taken back, down to where it began. back: what was open before. */
  const retire = (game, back) => old.showRetire(game, () => showNew(onRetire, 'The kingdom you leave then rests under “Saved kingdoms”.', () => retire(game, back), playing()), back);
  const folk = createPeople({ openDialog, row, onFly: f => onFly?.(f), onSelect: f => onSelect?.(f) });
  function showKingdom(game, start = 'home') {
    openPanel({ start, pages: {
      home: { title: 'Your kingdom', render: kingdomPage },
      ranks: { title: 'Ranks and moods', back: 'home', tabs: rankTabs },
      goals: { title: 'Goals', back: 'home', tabs: goalTabs },
      wonders: { title: 'The Seven Wonders', back: 'home', tabs: wonders.tabs },
      royal: { title: 'Royal wishes', back: 'home', tabs: reign.tabs },
      people: { title: 'People', back: 'home', tabs: game => [{ id: 'people', label: 'People', render: () => [peopleFacts(game), folk.sayings(game)] }, { id: 'chores', label: 'Chores', render: () => choresPage(game) }] },
      goods: { title: 'Goods', back: 'home', tabs: commerce.goodsTabs },
      taxes: { title: 'Taxes', back: 'home', tabs: taxes.tabs },
      bank: { title: 'Bank', back: 'home', render: bank.page },
      army: { title: 'Army', back: 'home', tabs: game => [{ id: 'soldiers', label: 'Soldiers', render: () => armyPage(game) }, { id: 'defence', label: 'Defence', render: () => defencePage(game) }] },
    } });
  }
  const showGoals = game => showKingdom(game, 'goals');
  const showArmy = game => showKingdom(game, mayFight(game) ? 'army' : 'home');
  function kingdomPage(game, nav) {
    const { threats } = game.rivals, link = (id, name, sign, fact, more) => pageLink(nav, id, undefined, { mark: icon(sign), name, fact, ...more });
    return h('ul', { class: 'page-links tiles' },
      link('ranks', RANKS[game.rank].name, 'crown', wayUp(game)),
      link('goals', 'Goals', 'star', tx`${game.done.length} of ${DEEDS.length} reached`),
      wonders.link(game, nav),
      reign.link(game, nav),
      link('people', 'People', 'people', game.staffing < 1 ? tx`Too few workers: ${percent(game.staffing)} of ${game.jobs} jobs filled` : tx`${people(game.population)}, all jobs filled`, { bad: game.staffing < 1 }),
      link('goods', 'Goods', 'crate', commerce.goodsFact(game)),
      taxes.link(game, nav),
      bank.link(game, nav),
      mayFight(game) && link('army', 'Army', 'shield', threats.length ? comingText(threats) : game.soldierRoom ? tx`${num(game.soldiers)} of ${num(game.soldierRoom)} soldiers` : 'No barracks yet', { bad: threats.length > 0, calls: threats.length > 0 }),
      old.canRetire(game) && pageLink({ go: () => { panel?.dialog.shut(); retire(game, () => showKingdom(game)); } }, 'retire', undefined, { mark: icon('home'), name: 'Retire', fact: 'Begin another kingdom, with this one as a neighbour' }));
  }

  function goalTabs(game, nav) {
    const next = RANKS[game.rank + 1], open = DEEDS.filter(d => !game.done.includes(d.id)), reached = DEEDS.filter(d => game.done.includes(d.id));
    const item = d => { const done = game.done.includes(d.id), have = Math.min(d.goal, d.have(game)), bar = meter('meter-leaf', d.name); bar.set(have / d.goal, tx`${num(have)} of ${num(d.goal)}`);
      return h('li', { class: done ? 'done' : '' }, icon(done ? 'check' : 'ring', 'rank-mark'), h('div', {}, h('div', { class: 'deed-head' }, h('b', {}, d.name), !done && h('p', { class: 'offer' }, rewardParts(d))), !done && h('p', {}, d.text), !done && h('div', { class: 'wish-row' }, bar.el, h('span', {}, tx`${num(have)} of ${num(d.goal)}`)))); };
    const now = () => [h('p', { class: 'describe' }, next ? tx`Next rank: ${next.name}. ${needs(next)}.` : 'You reached the highest rank.'), !next && h('ul', { class: 'page-links' }, wonders.link(game, nav)),
      reign.goal(game), commerce.wedding(game), open.length > 0 && h('ul', { class: 'ranks deeds' }, open.map(item))];
    return [{ id: 'open', label: 'Still open', render: now }, reached.length > 0 && { id: 'reached', label: tx`Reached: ${reached.length}`, render: () => h('ul', { class: 'ranks deeds' }, reached.map(item)) }];
  }

  const CHORE_ICONS = { water: 'drop', harvest: 'sheaf', tend: 'leaf', haul: 'crate', repair: 'tools' };
  function peopleFacts(game) {
    const pop = game.population, soldiers = game.soldiers, atWork = Math.min(game.jobs, Math.max(0, pop - soldiers)), idle = game.idle;
    const facts = [row('people', 'People', num(pop)), row('tools', 'At work', num(atWork), game.staffing < 1 ? tx`${num(game.jobs)} jobs wait, so some workplaces stand empty` : null)];
    if (soldiers) facts.push(row('shield', 'Soldiers', num(soldiers)));
    facts.push(row('hands', 'Free for chores', num(idle)));
    return h('dl', { class: 'facts' }, facts);
  }
  function choresPage(game) {
    const idle = game.idle, out = [];
    const list = game.chorePriority, plan = game.plannedChores();
    const give = (to, said) => { onChores?.(to); panel?.update(); panel?.say(said); };
    const move = (kind, by) => { const to = list.filter(k => k !== kind), i = list.indexOf(kind) + by; to.splice(i, 0, kind); give(to, tx`${CHORES[kind].name} is now number ${i + 1}.`); };
    out.push(h('p', { class: 'describe' }, 'What free hands do first'), !plan.length && h('p', { class: 'hint' }, idle < 5 ? 'Right now nobody has time for chores.' : 'Tonight there is nothing to do.'));
    const items = list.map((kind, i) => {
      const c = CHORES[kind], tonight = plan.filter(p => p.kind === kind).length;
      const grip = h('span', { class: 'grip', 'aria-hidden': 'true' }, icon(CHORE_ICONS[kind] ?? 'tools'), icon('grip'));
      const li = h('li', { class: 'chore', 'data-kind': kind }, grip, h('div', {}, h('b', {}, c.name, tonight > 0 && h('span', { class: 'badge' }, tx`${tonight} tonight`))),
        h('div', { class: 'chore-move' }, iconButton('', tx`${c.name} earlier`, 'up', () => move(kind, -1), { disabled: i === 0, 'data-k': `up-${kind}` }), iconButton('flip', tx`${c.name} later`, 'up', () => move(kind, 1), { disabled: i === list.length - 1, 'data-k': `down-${kind}` })));
      grip.addEventListener('pointerdown', e => dragChore(e, grip, li, give));
      return li;
    });
    out.push(h('ol', { class: 'sea-list chores' }, items), h('label', { class: 'switch' },
      h('input', { type: 'checkbox', role: 'switch', checked: game.replant, 'data-k': 'replant', onchange: e => { const on = e.currentTarget.checked; onReplant?.(on); panel?.say(on ? 'Withered plants will be planted again.' : 'Withered plants stay gone.'); } }),
      h('span', {}, h('b', {}, 'Replant withered plants'), h('span', {}, 'At night, for the usual price.'))));
    return out;
  }
  function dragChore(e, grip, li, give) {
    if (e.button) return;
    e.preventDefault(); grip.setPointerCapture(e.pointerId); li.classList.add('dragged');
    const list = li.parentElement, before = [...list.children];
    const over = ev => {
      const other = [...list.children].find(o => { const r = o.getBoundingClientRect(); return o !== li && ev.clientY > r.top && ev.clientY < r.bottom; });
      if (!other) return;
      // Past its middle only, or rows of different height would swap back and forth.
      const r = other.getBoundingClientRect(), down = li.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING;
      if (down ? ev.clientY > r.top + r.height / 2 : ev.clientY < r.top + r.height / 2) down ? other.after(li) : other.before(li);
      grip.setPointerCapture(ev.pointerId); // moving the row let go of it
    };
    const end = ev => {
      grip.removeEventListener('pointermove', over); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end);
      li.classList.remove('dragged');
      const now = [...list.children];
      if (ev.type === 'pointercancel') return list.replaceChildren(...before);
      if (now.some((o, i) => o !== before[i])) give(now.map(o => o.dataset.kind), tx`${CHORES[li.dataset.kind].name} is now number ${now.indexOf(li) + 1}.`);
    };
    grip.addEventListener('pointermove', over); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  }

  const inDays = n => (n <= 0 ? 'tonight' : n === 1 ? 'tomorrow' : tx`in ${n} days`);
  const rivalName = id => [...RIVALS, ...PORTS].find(r => r.id === id)?.name ?? id;
  const oddsWord = p => (p >= 0.9 ? 'Almost certain' : p >= 0.7 ? 'Very likely' : p >= 0.55 ? 'Likely' : p >= 0.45 ? 'Could go either way' : p >= 0.25 ? 'Risky' : 'Almost hopeless');
  /** The next attack in a few words. */
  const comingText = threats => { const t = [...threats].sort((a, b) => a.until - b.until)[0]; return tx`${rivalName(t.rival)} attacks ${inDays(t.until - lastGame.day)}`; };
  /** Attacks on their way to the player: who, where, how many, how long, and what helps. */
  function threatBox(game, id) {
    return game.rivals.threats.filter(t => !id || t.rival === id).map((t, i) => h('div', { class: 'threat' }, icon('shield'), h('div', {},
      h('b', {}, t.kind === 'invade' ? tx`${rivalName(t.rival)} wants to take ${t.land}, ${inDays(t.until - game.day)}` : tx`${rivalName(t.rival)} wants to raid ${t.land}, ${inDays(t.until - game.day)}`),
      h('p', {}, tx`${t.soldiers} ${t.soldiers === 1 ? 'soldier' : 'soldiers'} are coming.${tx` Your defence there is ${num(game.defenceOf(t.land))}.`}${tx` Their chance to win: ${percent(t.odds)}.`}`),
      i === 0 && h('p', { class: 'hint' }, 'What helps: train soldiers, build a watchtower or walls there, or make peace.'))));
  }
  /** A button that goes on by itself while it is held down. */
  function held(el, run) {
    let timer = 0, ran = false;
    const stop = () => clearInterval(timer), again = () => { if (el.disabled || !el.isConnected) return stop(); ran = true; run(); };
    el.addEventListener('pointerdown', () => { stop(); ran = false; timer = setTimeout(() => { timer = setInterval(again, 90); }, 350); });
    for (const end of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(end, stop);
    el.addEventListener('click', e => { stop(); if (!ran || !e.detail) run(); ran = false; }); // the click that ends a long press counts no more
    return el;
  }
  let trainN = 1, dismissN = 1;
  const stepper = (key, label, value, max, set) => h('div', { class: 'stepper', role: 'group', 'aria-label': label },
    iconButton('', 'Fewer', 'minus', order(() => set(value - 1)), { disabled: value <= 1, 'data-k': `${key}-less` }), h('output', { 'aria-live': 'polite' }, String(value)), iconButton('', 'More', 'plus', order(() => set(value + 1)), { disabled: value >= max, 'data-k': `${key}-more` }));
  function armyPage(game) {
    const { soldiers, soldierRoom: room = 0 } = game, free = Math.max(1, room - soldiers), upkeep = game.upkeep, away = game.away;
    trainN = clamp(trainN, 1, free); dismissN = clamp(dismissN, 1, Math.max(1, soldiers - away));
    const train = game.trainOffer(trainN), can = blockedBy(train);
    return [threatBox(game),
      h('dl', { class: 'facts' }, row('shield', 'Soldiers', tx`${num(soldiers)} of ${num(room)}`, room ? away ? tx`${num(away)} away at sea` : 'Room in your barracks' : 'Build barracks to house soldiers'),
        upkeep > 0 && soldiers > 0 && row('coin', 'Upkeep a day', signedCash(-upkeep), 'Soldiers eat, but do not work', 'loss')),
      h('ul', { class: 'sea-list' },
        entry('Train', [offer({ cost: train.cost }), why(can)], h('div', { class: 'army-order' }, stepper('train', 'Soldiers to train', trainN, free, n => { trainN = n; }), orderButton('train', tx`Train ${trainN}`, () => onTrain?.(trainN), { disabled: !!can })), can ? 'blocked' : ''),
        soldiers > away && entry('Send home', text('They go back to work.'), h('div', { class: 'army-order' }, stepper('dismiss', 'Soldiers to send home', dismissN, soldiers - away, n => { dismissN = n; }), orderButton('dismiss', tx`Dismiss ${dismissN}`, () => onDismiss?.(dismissN), { cls: 'btn-plain' }))))];
  }
  function defencePage(game) {
    const lands = game.lands.filter(name => name === 'Home' || game.figures.some(f => landAt(f.x, f.y)?.name === name));
    return [h('p', { class: 'hint' }, 'Soldiers at home, watchtowers and walls keep a land safe.'),
      h('ul', { class: 'defence' }, lands.map(name => { const d = game.defenceOf(name); return h('li', {}, h('span', {}, name), h('b', { class: d ? '' : 'loss' }, d ? num(d) : 'none')); }))];
  }

  // ---------- sea: ships and islands ----------
  /** start: 'storm' for the page of Stormwatch, 'land' for the islands that can be had. */
  function showSea(game, start = 'home') {
    openPanel({ start: start === 'storm' ? 'storm' : 'home', tab: start, pages: {
      home: { title: 'The sea', tabs: (game, nav) => { const free = freeIslands(game); return [{ id: 'ships', label: 'Ships', calls: !visited && storm.calls(game), render: () => [!visited && storm.link(game, nav), shipsPart(game)] },
        !visited && (free.length > 0 || game.seaOffers) && { id: 'land', label: 'New land', render: () => [sea.part(game), landPart(game, free)] }, { id: 'mine', label: 'Your islands', render: () => islandsPart(game) }]; } },
      storm: { title: 'Stormwatch', back: 'home', tabs: storm.tabs },
    } });
  }
  const sea = createSea({ openDialog, islandView, order, entry, why: reason => why(reason), onBuy: onBuyIsland, onMake: () => { panel?.dialog.shut(); menu?.dismiss(); onMakeLand?.(); } });
  const visit = (land, name = land.name) => iconButton('look', tx`Look at ${name}`, 'search', () => { panel?.dialog.shut(); menu?.dismiss(); onVisit?.(land); });
  const storm = createStorm({ openDialog, order, orderButton, entry, why, row, pair, meter, held, oddsWord, inDays, visit, pageLink, onStorm, onClock });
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
        VOYAGES[v.kind].repeats && h('label', { class: 'repeat' }, h('input', { type: 'checkbox', checked: v.again, 'data-k': `again-${i}`, onchange: e => onRepeat?.(v, e.currentTarget.checked) }), 'Sail again'))))),
      game.ships > 0 && offers('Send a ship', ['trade', ...(game.old ? ['friends'] : []), 'far', 'cruise', 'journey'].map(kind => ({ ...game.voyageOffer(kind), kind })), (o, reason) =>
        entry(VOYAGES[o.kind].name, [text(VOYAGES[o.kind].text), offer(o), why(reason)], orderButton(`send-${o.kind}`, 'Send', () => onSail?.(o.kind), { disabled: !!o.reason }), o.reason ? 'blocked' : ''))];
  }
  const freeIslands = game => ISLANDS.filter(l => l.kind !== 'storm' && !game.isSettled(l));
  const landPart = (game, free) => offers('Islands nearby', free.map(l => ({ ...game.voyageOffer('settle', l), l })), (o, reason) =>
    entry(o.l.name, [text(o.l.text), offer(o), why(reason)], h('div', { class: 'sea-buttons' }, visit(o.l), orderButton(`settle-${o.l.name}`, 'Settle', () => onSail?.('settle', o.l), { disabled: !!o.reason })), o.reason ? 'blocked' : ''));
  function islandsPart(game) {
    const mine = LANDS.filter(l => ISLANDS.includes(l) ? game.isSettled(l) : l.rival && game.lands.includes(l.name) && game.figures.some(f => landAt(f.x, f.y) === l)), start = startNow();
    return [compact.matches && button('btn-plain', 'Map of all islands', () => { panel?.dialog.shut(); onMap(); }, 'map'), h('ul', { class: 'sea-list own-islands' }, [LANDS[0], ...mine].map(l => entry(l.name, text(people(game.peopleOn(l))), visit(l))), old.entryFor(game, entry)),
      start?.id === 'random' && h('p', { class: 'hint' }, tx`Map code: ${codeOf(start.seed)}`)];
  }

  // ---------- the kingdoms across the sea: trade, friendship, war ----------
  const admirationWord = n => (n < 20 ? 'Hardly any' : n < 40 ? 'Curious' : n < 60 ? 'Charmed' : n < 80 ? 'In awe' : 'Head over heels');
  const STATUS = { ally: 'Your ally', joined: 'Part of your kingdom', conquered: 'Conquered by you' };
  const plan = { kind: 'raid', land: '', soldiers: Infinity };
  /** A meter from lo to hi with the fill starting at zero, so friend and foe go different ways. */
  function scale(label, value, lo, word, cls) {
    const at = n => (n - lo) / (100 - lo) * 100, from = at(Math.min(0, value)), to = at(Math.max(0, value));
    const fill = h('i'); fill.style.left = from + '%'; fill.style.width = to - from + '%'; fill.hidden = value === 0;
    return h('div', { class: 'scale' }, h('span', {}, label), h('b', {}, `${tr(word)} (${sign(value).replace('+', '')}${dec(value)})`),
      h('div', { class: `meter scale-bar ${cls} ${value < 0 ? 'below' : ''} ${lo < 0 ? 'two-way' : ''}`, role: 'meter', 'aria-label': label, 'aria-valuemin': lo, 'aria-valuemax': 100, 'aria-valuenow': Math.round(value), 'aria-valuetext': word }, fill));
  }
  const dot = color => { const s = h('span', { class: 'dot', 'aria-hidden': 'true' }); s.style.background = color; return s; };
  const commerce = createCommerce({ onRival, entry, why, orderButton });
  /** id: the kingdom to start with; without one, both. */
  function showRivals(game, id) {
    if (visited) { const r = game.rivals.list.find(r => r.id === id); return openDialog({ title: r.info.name, body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, r.info.text), h('dl', { class: 'facts' }, row('crown', 'Ruler', r.info.ruler), row('people', 'People', people(r.population)))), actions: [{ label: 'Close', cls: 'btn-rose', focus: true }] }); }
    const of = page => (game, nav, id) => page(game, nav, game.rivals.list.find(r => r.id === id));
    openPanel({ start: id && game.rivals.awake ? 'kingdom' : 'home', param: id, pages: {
      home: { title: 'Neighbours', render: rivalsPage },
      kingdom: { title: rivalName, back: 'home', tabs: of(rivalTabs) },
      port: { title: id => tx`Trade with ${rivalName(id)}`, back: 'home', render: (game, nav, id) => [text(game.rivals.get(id).info.text), commerce.tradePage(game, nav, id)] },
    } });
  }
  const independent = r => r.status !== 'joined' && r.status !== 'conquered';
  /** How things stand between the player and a kingdom. */
  const standing = r => STATUS[r.status] ?? r.attitude;
  const dealsText = n => (n ? tx`${n} ${n === 1 ? 'deal' : 'deals'} running` : 'No deals running');
  const dealsWith = (game, id) => game.rivals.deals.filter(d => d.rival === id).length;
  function rivalsPage(game, nav) {
    const all = game.rivals;
    if (!all.awake) return [h('p', { class: 'describe' }, 'Two other kingdoms live far across the sea. They will notice you once you are a City.'),
      h('ul', { class: 'sea-list' }, RIVALS.map(r => entry(tx`${r.ruler} of ${r.name}`, text(r.text), dot(r.color))))];
    const port = p => { const mark = icon('ship'); mark.style.background = p.info.color; return pageLink(nav, 'port', p.id, { mark, name: p.info.name, fact: [h('span', {}, p.info.ruler), h('span', {}, dealsText(dealsWith(game, p.id)))] }); };
    return h('ul', { class: 'page-links kingdoms' }, all.ports.map(port), all.list.map(r => {
      const threats = all.threats.filter(t => t.rival === r.id), mark = icon('crown'); mark.style.background = r.info.color;
      return pageLink(nav, 'kingdom', r.id, { mark, name: r.info.name, calls: threats.length > 0, fact: [h('span', {}, r.info.ruler), h('span', { class: r.atWar ? 'loss' : '' }, standing(r)),
        independent(r) && !r.atWar && h('span', {}, dealsText(dealsWith(game, r.id))), threats.length > 0 && h('span', { class: 'loss' }, comingText(threats))] });
    }));
  }
  const stateOf = r => r.atWar ? h('p', { class: 'rival-state war' }, icon('swords'), tx`You are at war with ${r.info.name}.`) : r.status === 'ally' && h('p', { class: 'rival-state' }, icon('hands'), tx`${r.info.name} is your ally.`);
  /** One thing to do with a kingdom: what it takes, what it brings, and the button. */
  const rivalRow = (r, key, name, o, label, action, extra) => { const no = blockedBy(o); return entry(name, [text(o.text ?? extra), offer(o), why(no)], orderButton(key, label, () => onRival?.(action, r.id), { disabled: !!no }), no ? 'blocked' : ''); };
  const peaceRow = (game, r) => r.atWar && rivalRow(r, 'peace', 'Make peace', game.rivals.peaceOffer(r.id), 'Offer', 'makePeace', 'The fighting stops at once.');
  /** All about one kingdom: how it likes the player, trade and war. */
  const rivalTabs = (game, nav, r) => [{ id: 'friends', label: 'Friendship', render: () => rivalPage(game, r) },
    independent(r) && { id: 'trade', label: 'Trade', render: () => commerce.tradePage(game, nav, r.id) },
    independent(r) && mayFight(game) && { id: 'war', label: 'War', calls: game.rivals.threats.some(t => t.rival === r.id), render: () => warPage(game, r) }];
  function rivalPage(game, r) {
    const all = game.rivals, { id, info } = r, land = LANDS.find(l => l.name === info.land);
    const head = h('div', { class: 'rival-head' }, h('div', {}, h('b', { class: 'rival-ruler' }, info.ruler), independent(r) && h('p', { class: 'hint' }, `${tr(people(r.population))}, ${tr(tx`${r.soldiers} ${r.soldiers === 1 ? 'soldier' : 'soldiers'}`)}`)), land && visit(land));
    if (!independent(r)) return [head, h('p', { class: 'rival-state' }, icon('crown'), tx`${info.name} is ${STATUS[r.status]}.`)];
    return [head, stateOf(r),
      scale('Relation', r.relation, -100, r.attitude, 'meter-leaf'), scale('Admiration for you', r.admiration, 0, admirationWord(r.admiration), 'meter-rose'),
      r.admiration >= 50 && h('p', { class: 'hint' }, game.rank > 4 ? tx`When it is full, ${info.name} joins your kingdom.` : 'It stops at 60 until you rule the Isles of Love.'),
      h('ul', { class: 'sea-list' }, peaceRow(game, r),
        rivalRow(r, 'gift', 'Send a gift', { ...all.giftOffer(id), text: r.request ? all.giftOffer(id).text : '' }, 'Send', 'gift'),
        !r.atWar && rivalRow(r, 'feast', 'Invite to a feast', { ...all.feastOffer(id), text: '' }, 'Invite', 'feast'),
        !r.atWar && r.status !== 'ally' && rivalRow(r, 'ally', 'Alliance', { ...all.allyOffer(id), relation: 0, text: 'Allies never attack each other.' }, 'Propose', 'ally'))];
  }
  function warPage(game, r) {
    const { id, info } = r, all = game.rivals;
    if (r.atWar) return [threatBox(game, id), stateOf(r), planner(game, r), h('ul', { class: 'sea-list' }, peaceRow(game, r))];
    const o = all.warOffer(id), most = all.mostToSend;
    return [threatBox(game, id), stateOf(r) || h('p', { class: 'rival-state' }, icon('hands'), tx`You are at peace with ${info.name}.`), h('ul', { class: 'sea-list' },
      entry('Declare war', [text(o.text ?? 'For when words have failed.'), r.status !== 'ally' && most > 0 && text(tx`Chance to win a raid with ${most} ${most === 1 ? 'soldier' : 'soldiers'}: ${percent(all.attackOffer(id, 'raid', (r.lands ?? [info.land])[0], most).odds)}.`), offer({ love: -(o.loveCost ?? 0) }), why(o.reason)],
        orderButton('war', 'War', () => confirmWar(info, o, () => onRival?.('declareWar', id)), { cls: 'btn-plain', icon: 'swords', disabled: !!o.reason }), o.reason ? 'blocked' : ''))];
  }
  function confirmWar(info, o, run) {
    openDialog({ title: tx`Declare war on ${info.name}?`, cls: 'dialog-destroy', body: h('p', { class: 'describe' }, tx`All deals with ${info.name} end and ${info.ruler} will send soldiers.${o.loveCost ? tx` It costs you ${o.loveCost}% love at once.` : ''}`),
      actions: [{ label: 'Keep the peace', cls: 'btn-plain', focus: true }, { label: 'Declare war', cls: 'btn-rose', icon: 'swords', run: order(run) }] });
  }
  /** Plans an attack: what for, how many, the chance to win, and one button. Every choice changes the words in place, never the whole panel. */
  function planner(game, r) {
    const all = game.rivals, lands = r.lands ?? [r.info.land], most = Math.max(1, all.mostToSend);
    if (all.armies.some(a => a.own && a.rival === r.id && !a.back)) return h('p', { class: 'rival-state' }, icon('ship'), 'An army is already on its way there.');
    if (!lands.includes(plan.land)) plan.land = lands[0];
    if (!DIFFICULTIES[game.difficulty].invasions) plan.kind = 'raid';
    const goal = (kind, sign, name) => {
      const gain = h('span', {});
      return { kind, gain, el: h('label', { class: 'plan-goal' }, h('input', { type: 'radio', class: 'sr', name: 'kind', checked: plan.kind === kind, 'data-k': `kind-${kind}`, onchange: () => { plan.kind = kind; show(); } }), icon(sign), h('span', {}, h('b', {}, name), gain)) };
    };
    const goals = [goal('raid', 'coin', 'Raid'), DIFFICULTIES[game.difficulty].invasions && goal('invade', 'flag', 'Invade')].filter(Boolean);
    const where = name => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'land', checked: plan.land === name, 'data-k': `land-${name}`, onchange: () => { plan.land = name; show(); } }), h('span', {}, name));
    // plan.soldiers stays Infinity for "all of them", also when more are trained later.
    const step = by => { const n = clamp(plan.soldiers, 1, most) + by; plan.soldiers = n >= most ? Infinity : Math.max(1, n); show(); };
    const less = held(iconButton('', 'Fewer', 'minus', null, { 'data-k': 'soldiers-less' }), () => step(-1)), more = held(iconButton('', 'More', 'plus', null, { 'data-k': 'soldiers-more' }), () => step(1));
    const count = h('output', { 'aria-live': 'polite' }), odds = h('b', {}), bar = meter('', 'Chance to win'), takes = h('div', {}), no = h('p', { class: 'reason' });
    const send = button('btn-rose', 'Attack', order(() => onRival?.('attack', r.id, plan.kind, plan.land, clamp(plan.soldiers, 1, most))), 'swords', { 'data-k': 'attack' });
    const show = () => {
      const n = clamp(plan.soldiers, 1, most), offerFor = kind => all.attackOffer(r.id, kind, plan.land, n), o = offerFor(plan.kind), chance = o.odds ?? 0, reason = blockedBy(o);
      for (const g of goals) setText(g.gain, g.kind === 'raid' ? tx`Take about ${cash(offerFor('raid').loot)}` : tx`Take ${plan.land}`);
      setText(count, String(n));
      if (n <= 1 && document.activeElement === less) more.focus(); else if (n >= most && document.activeElement === more) less.focus();
      less.disabled = n <= 1; more.disabled = n >= most;
      setText(odds, `${tr(oddsWord(chance))}: ${percent(chance)}`);
      bar.el.classList.toggle('meter-leaf', chance >= 0.55); bar.el.classList.toggle('meter-rose', chance < 0.55); bar.set(chance, percent(chance));
      takes.replaceChildren(h('p', { class: 'offer' }, pair('moon', days(o.days)), pair('ship', `${o.ships} ${o.ships === 1 ? 'ship' : 'ships'}`), pair('broken', h('b', { class: 'loss' }, signedLove(-o.loveCost)))));
      setText(no, reason); no.hidden = !reason; send.disabled = !!reason;
    };
    show();
    return h('section', { class: 'plan', 'aria-label': 'Plan an attack' },
      h('div', { class: 'plan-goals', role: 'radiogroup', 'aria-label': 'Plan an attack' }, goals.map(g => g.el)),
      lands.length > 1 && h('fieldset', { class: 'choices' }, h('legend', {}, 'Where'), lands.map(where)),
      h('div', { class: 'plan-soldiers' }, h('b', {}, 'Soldiers'), h('div', { class: 'stepper', role: 'group', 'aria-label': 'Soldiers to send' }, less, count, more)),
      h('p', { class: 'hint' }, tx`Each ship carries ${CREW} soldiers. Free ships: ${Math.max(0, game.freeShips)}.`),
      h('div', { class: 'plan-odds' }, odds, bar.el, takes), no, send);
  }

  // ---------- visitor, festival, seasons, journal, menu ----------
  function showVisitor(game) {
    const v = game.visitor;
    if (!v) return;
    const left = v.until - game.day;
    const dialog = openDialog({ title: v.name, cls: 'dialog-visitor', body: h('div', { class: 'dialog-body' },
      h('div', { class: 'visitor-words' }, icon('guest'), h('p', { class: 'describe' }, v.text)),
      h('ul', { class: 'answers' }, v.choices.map(c => { const no = blockedBy(c); return h('li', {}, h('button', { type: 'button', class: 'answer', disabled: !!no, onclick: () => { dialog.shut(); onVisitorAnswer?.(c.id); } }, h('b', {}, c.label), c.text && h('span', {}, c.text), no && h('span', { class: 'why' }, no))); })),
      h('p', { class: 'hint' }, left <= 1 ? 'Leaves tomorrow. You can close this and decide later today.' : tx`Stays ${days(left)}. You can close this and decide later.`)) });
  }
  function showFestival(game) {
    const on = game.festival, o = game.festivalOffer(), no = blockedBy(o);
    openDialog({ title: on ? on.feast ? 'A feast for everyone' : on.ball ? 'The winter ball is on' : 'The festival is on' : 'Hold a festival?', cls: 'dialog-upgrade', body: h('div', { class: 'dialog-body' }, figureHead('Plaza', on ? tx`It lasts until day ${on.until}` : 'Music, lanterns and dancing', !on && h('p', { class: 'price' }, icon('coin'), cash(o.cost))),
      h('dl', { class: 'facts' }, !on && o.days > 0 && row('moon', 'Lasts', days(o.days)), (on ?? o).love ? row('heart', 'Love a day', signedLove((on ?? o).love), null, 'gain') : null, (on ?? o).income ? row('coin', 'Money a day', `+${percent((on ?? o).income + 1e-9)}`, null, 'gain') : null,
        !on && o.played ? row('star', 'Music', `+${percent(o.played)}`, 'Your own instruments make it stronger. This is counted already.', 'gain') : null,
        guestRow(row, on ?? o, on?.games || on?.ball)),
      on?.feast && h('p', { class: 'hint' }, 'All bars were full for five nights, so your people celebrate on their own.'),
      !on && no && h('p', { class: 'reason' }, no)),
      actions: on ? [{ label: 'Close', focus: true }] : [{ label: 'Not now', cls: 'btn-plain', focus: !!no }, { label: 'Hold the festival', cls: 'btn-rose', icon: 'flags', disabled: !!no, focus: !no, run: () => onFestival?.() }] });
  }
  /** What the weather is now, and what it will be tomorrow. */
  function showWeather(game) {
    weatherButton.hidden = !game.hasWeather;
    if (weatherButton.hidden) return;
    const now = game.weather, next = game.outlook(2)[1], w = WEATHER[now.id], detail = game.station.level > 0;
    if (weatherButton.dataset.weather !== now.id) { weatherButton.dataset.weather = now.id; weatherIcon.innerHTML = ICONS[`w-${now.id}`]; }
    weatherButton.dataset.tone = now.id === 'fair' ? 'plain' : w.good ? 'good' : 'bad';
    setText(weatherName, now.id === 'fair' ? tr(w.name) : `${tr(w.name)} ${now.day}/${now.length}`);
    setText(weatherNext, next && next.id !== now.id ? tx`Then ${WEATHER[next.id].name.toLowerCase()}` : '');
    weatherButton.title = now.id === 'fair' ? tx`${w.name}. ${w.text}` : tx`${w.name}${detail ? `, ${SEVERITY_NAMES[now.severity].toLowerCase()}` : ''}. ${w.text}`;
    weatherButton.setAttribute('aria-label', weatherButton.title);
  }
  /** Days that come one after the other with the same weather are one line. */
  const spansOf = list => list.reduce((out, d) => {
    const last = out.at(-1);
    if (last && last.id === d.id && last.severity === d.severity && last.to === d.day - 1) last.to = d.day;
    else out.push({ id: d.id, severity: d.severity, from: d.day, to: d.day });
    return out;
  }, []);
  function showForecast(game) {
    const now = game.weather, w = WEATHER[now.id], range = game.lookahead, level = game.station.level;
    const upcoming = spansOf(game.outlook(range).slice(1).filter(d => d.id !== 'fair')).filter(s => s.from > game.day);
    const effects = id => Object.entries(EFFECTS[id]?.income ?? {}).map(([type, m]) => `${type === 'all' ? tr('Everything') : tr(labelOf(type))} ${m > 1 ? '+' : '−'}${Math.round(Math.abs(m - 1) * 100)}%`).join(', ');
    const spanText = sp => sp.from === sp.to ? tx`Day ${dayNo(sp.from)}` : tx`Days ${dayNo(sp.from)} to ${dayNo(sp.to)}`;
    const row = sp => h('li', {}, icon(`w-${sp.id}`, 'rank-mark'), h('div', {}, h('b', {}, WEATHER[sp.id].name, level > 0 && h('span', { class: 'badge' }, SEVERITY_NAMES[sp.severity])), h('p', {}, spanText(sp), ' · ', WEATHER[sp.id].tip || WEATHER[sp.id].text)));
    const seasons = game.seasonsOf();
    const today = () => [
        h('div', { class: 'weather-today' }, icon(`w-${now.id}`, 'weather-big'), h('div', {}, h('p', {}, w.text), now.id !== 'fair' && h('p', { class: 'hint' }, level > 0 ? tx`${SEVERITY_NAMES[now.severity]} spell.` : 'A weather station tells how bad it is.'), effects(now.id) && h('p', { class: 'hint' }, effects(now.id)), w.tip && h('p', { class: 'hint' }, w.tip))),
        h('p', { class: 'hint' }, level ? tx`Your weather station sees ${range} days ahead.` : 'Without a weather station you see two days ahead. A station sees further and tells how bad it will be.'),
        upcoming.length ? h('ol', { class: 'ranks seasons' }, upcoming.map(row)) : h('p', { class: 'describe' }, 'Nothing special is coming.'),
        h('p', { class: 'hint' }, tx`This year: ${seasons.map(s => `${tr(s.name)} ${s.days}`).join(' · ')}`)];
    const climates = () => h('ul', { class: 'climates' }, game.climates.map(c => h('li', {}, h('b', {}, c.land.name), h('p', {}, [...c.worse.map(id => tx`${WEATHER[id].name} hits harder`), ...c.better.map(id => tx`${WEATHER[id].name} is milder`)].join(', ')))));
    openPanel({ cls: 'dialog-ranks dialog-weather', pages: { home: { title: now.id === 'fair' ? w.name : tx`${w.name}, day ${now.day} of ${now.length}`, tabs: () => [{ id: 'today', label: 'Weather', render: today }, game.climates.length > 0 && { id: 'islands', label: 'Islands', render: climates }] } } });
  }
  function showSeasons(game) {
    const here = game.seasonsOf(), next = game.seasonsOf(game.year + 1);
    openDialog({ title: tx`${game.season.name}, day ${game.seasonDay} of ${game.season.days}`, cls: 'dialog-ranks', body: h('div', { class: 'dialog-body' }, h('ol', { class: 'ranks seasons' }, here.map(s =>
      h('li', { class: s.id === game.season.id ? 'now' : '' }, icon(s.id, 'rank-mark'), h('div', {}, h('b', {}, s.name, h('span', { class: 'badge' }, tx`${s.days} days`), s.id === game.season.id && h('span', { class: 'badge' }, 'Now')), h('p', {}, s.text))))),
      game.hasWeather && h('p', { class: 'hint' }, tx`Next year: ${next.map(s => `${tr(s.name)} ${s.days}`).join(' · ')}`),
      LANDS.filter(l => game.ownSeason(l) && game.isOpen(l)).map(l => h('p', { class: 'hint' }, tx`${l.name} has a season of its own: ${game.seasonAt(l).name.toLowerCase()}.`))) });
  }
  /** Each language is offered in its own words. */
  const languageButtons = cls => Object.entries(LANGUAGES).filter(([id]) => id !== language).map(([id, name]) => button(cls, name, () => onLanguage?.(id), 'globe', { lang: id }));
  /** From the large to the small: the kingdom, the places to go, switches, and the way out. Saved and online kingdoms, the World Fair and the move to another browser are on the title. */
  function showMenu() {
    const leave = run => () => { panel?.dialog.shut(); run(); };
    const tile = (label, name, tint, run, calls) => h('button', { type: 'button', class: `menu-tile ${calls ? 'calls' : ''}`, onclick: leave(run) }, h('span', { class: `tile-mark ${tint}` }, icon(name)), h('span', {}, label));
    const place = (label, name, tint, from) => tile(label, name, tint, () => from.click(), from.classList.contains('calls'));
    const toggle = (key, label, name, on, run) => h('button', { type: 'button', class: 'menu-switch', 'data-k': key, 'aria-pressed': String(on), onclick: run }, h('span', { class: 'switch-mark' }, icon(name)), h('span', {}, label));
    const foot = (...list) => list.some(Boolean) && h('div', { class: 'menu-foot' }, list);
    openPanel({ cls: 'dialog-menu', pages: { keys: { title: 'Keyboard shortcuts', back: 'home', render: (game, nav) => keys.page(nav) }, home: { title: 'Menu', render: (game, nav) => {
      const next = RANKS[game.rank + 1], from = RANKS[game.rank].population, way = meter('meter-plum', 'People until the next rank');
      if (next) way.set((game.population - from) / (next.population - from));
      const switches = h('div', { class: 'menu-switches', role: 'group', 'aria-label': 'Settings' },
        toggle('sound', 'Sound', soundOn ? 'sound' : 'mute', soundOn, () => { onToggleSound?.(); panel?.update(); }),
        toggle('ambience', 'Town and nature', 'leaf', soundOn && ambienceOn, () => onToggleAmbience?.()), toggle('saver', 'Battery saver', 'battery', saverOn, () => onToggleSaver?.()),
        toggle('pops', [h('span', {}, 'Signs and bubbles'), h('b', {}, POPS[popsShown])], 'alert', popsShown !== 'off', () => onTogglePops?.()),
        onToggleBattles && toggle('battles', [h('span', {}, 'Battles'), h('b', {}, battlesShown ? 'Show' : 'Only the news')], 'flag', battlesShown, onToggleBattles),
        KEYBOARD && h('button', { type: 'button', class: 'menu-switch', 'data-k': 'go-keys-', onclick: e => { e.currentTarget.focus(); nav.go('keys'); } }, h('span', { class: 'switch-mark' }, icon('keys')), h('span', {}, 'Keyboard shortcuts')),
        Object.entries(LANGUAGES).filter(([id]) => id !== language).map(([id, name]) => h('button', { type: 'button', class: 'menu-switch', lang: id, onclick: () => onLanguage?.(id) }, h('span', { class: 'switch-mark' }, icon('globe')), h('span', {}, name))));
      if (visited) return [h('div', { class: 'menu-tiles' }, tile('Map of all islands', 'map', 'sea', () => onMap()), tile('All buildings', 'list', 'brick', () => watch.listButton.click()), fair.served && tile('World Fair', 'flags', 'plum', fair.showFair)),
        switches, foot(visited.card && button('btn-plain', 'Report this kingdom', leave(() => fair.report(visited.card)), 'info'))];
      if (town) return [h('div', { class: 'menu-tiles' }, tile('About this town', 'flag', 'plum', () => daily.showAbout(town)), place('All buildings', 'list', 'brick', watch.listButton), place('What next?', 'bulb', 'sun', adviceButton),
          place('Journal', 'book', 'wood', journalButton), tile('How to play', 'guest', 'leaf', () => guide.showHelp()), tile('Start this town again', 'undo', 'sea', () => onTownAgain())),
        switches, foot(button('btn-plain', 'Back to my kingdom', leave(() => onLeave()), 'home'))];
      return [
        h('button', { type: 'button', class: `menu-kingdom ${kingdomButton.classList.contains('calls') ? 'calls' : ''}`, onclick: leave(() => kingdomButton.click()) }, h('span', { class: 'tile-mark' }, icon('flag')),
          h('span', { class: 'menu-words' }, h('b', {}, 'Your kingdom'), h('span', {}, tr(RANKS[game.rank].name), ' · ', wayUp(game)), next && way.el), icon('arrow', 'page-arrow')),
        h('div', { class: 'menu-tiles' }, place('Neighbours', 'crown', 'plum', kingdomsButton), place('The sea', 'ship', 'sea', seaButton), place('All buildings', 'list', 'brick', watch.listButton),
          place('Journal', 'book', 'wood', journalButton), place('What next?', 'bulb', 'sun', adviceButton), tile('How to play', 'guest', 'leaf', () => guide.showHelp())),
        account.calls() && h('button', { type: 'button', class: 'menu-tile menu-online calls', onclick: leave(account.show) }, icon('cloud'), h('span', {}, 'Online kingdoms'), account.state()),
        switches, foot(button('btn-plain', 'Show your kingdom', leave(() => share(lastGame)), 'guest'), button('btn-plain', 'Back to the title', leave(() => onMenu?.()), 'arrow'))];
    } } } });
  }

  /** A kingdom lives in one browser. A link takes it to another one, and a link from there is pasted here. send: there is a kingdom to take along. */
  function showMove(send) {
    const paste = h('input', { type: 'text', class: 'link-field', 'aria-label': 'Paste a link', placeholder: 'Paste a link', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    const dialog = openDialog({ title: 'Move to another browser', cls: 'dialog-move', body: h('div', { class: 'dialog-body' },
      send && [h('p', { class: 'describe' }, tx`This link holds your whole kingdom, as it is on day ${lastGame.day}. Open it in the other browser and go on there.`), linkBox('Link with your kingdom', 'Copied. Paste it into the address bar of the other browser.', onLink()),
        h('p', { class: 'hint' }, 'Your kingdom stays here too. What you do later in one browser does not reach the other.'),
        !isKept() && h('p', { class: 'reason' }, 'This browser does not keep your kingdom. Copy the link before you close or refresh the page.')],
      h('h3', {}, 'Bring a kingdom here'), h('p', { class: 'hint' }, 'Paste a link that you copied in another browser, or one to look around.'),
      h('form', { class: 'link-form', onsubmit: e => { e.preventDefault(); if (paste.value.trim()) { const { value } = paste; dialog.shut(); onBring(value); } } }, paste, h('button', { type: 'submit', class: 'btn btn-wood btn-small' }, 'Open'))) });
  }
  /** What to call the kingdom that is visited, also one that was never named. */
  const nameOfHost = game => nameFrom(visited.name) || tr(game.title);
  /** The page about it: how it stands, and its islands. */
  function showVisited(game) {
    const lands = LANDS.filter((l, i) => !i || ISLANDS.includes(l) && game.isSettled(l)), map = STARTS.find(s => s.id === (startNow()?.id ?? 'classic'));
    openPanel({ title: 'About this kingdom', render: () => [
      h('p', { class: 'level' }, typed(nameOfHost(game))), h('p', { class: 'describe' }, factsOf(game)),
      h('dl', { class: 'facts' }, row('crown', 'Rank', RANKS[game.rank].name), row(game.season.id, 'Season', game.season.name, tx`Year ${game.year}`), row('coin', 'Money', cash(Math.floor(game.money)), tx`${signedCash(game.moneyProduction)} a day`),
        row('heart', 'Love', lovePercent(game.love) + '%', game.mood.name), row('star', 'Goals', tx`${game.done.length} of ${DEEDS.length} reached`), row('home', 'Map', map.name, DIFFICULTIES[game.difficulty].name)),
      h('h3', {}, 'Islands'), h('ul', { class: 'sea-list' }, lands.map(l => { const name = l === LANDS[0] ? 'First island' : l.name; return entry(name, text(people(game.peopleOn(l))), visit(l, name)); }))] });
  }
  const inShort = game => tx`Day ${game.day}, ${people(game.population)}, ${cash(game.money)}`;
  function askBring(game, own, take) {
    openDialog({ title: 'A kingdom has arrived', cls: 'dialog-move', dismissible: false, body: h('div', { class: 'dialog-body' },
      h('p', { class: 'describe' }, inShort(game)), own && h('p', { class: 'hint' }, tx`Your own kingdom then waits under "Saved kingdoms": ${inShort(own)}.`)),
    actions: [{ label: 'Not now', cls: 'btn-plain', focus: Boolean(own) }, { label: 'Play this one', cls: 'btn-rose', icon: 'love', focus: !own, run: take }] });
  }
  const showBadLink = then => openDialog({ onDismiss: then, title: 'This link does not work', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, 'No kingdom could be read from it. It may have been cut off on the way. Copy it again. Nothing has changed here.')), actions: [{ label: 'Close', cls: 'btn-rose', focus: true, run: then }] });
  const showNotKept = () => openDialog({ title: 'This map cannot open here', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, 'This browser cannot keep a kingdom, so only the land you see can be played.')), actions: [{ label: 'Close', cls: 'btn-rose', focus: true }] });

  const needs = r => r.love ? tx`${r.population} people, ${r.love}% love, love not falling${r.islands ? r.islands < ISLANDS.filter(l => !l.shape).length ? tx`, ${r.islands} islands settled` : tx`, all ${r.islands} islands settled` : ''}${r.rivals ? r.rivals === 1 ? ', one rival allied, joined or conquered' : ', both rivals allied, joined or conquered' : ''}` + (r.wedding ? tr(', a Great Wedding') : '') : r.population ? people(r.population) : 'Where you start';
  /** How far it is to the next rank, in a few words. */
  const wayUp = game => { const next = RANKS[game.rank + 1]; return next ? tx`${game.population} of ${next.population} people for ${next.name}` : 'Highest rank'; };
  const showRanks = () => openPanel({ cls: 'dialog-ranks', pages: { home: { title: 'Ranks and moods', tabs: rankTabs } } });
  /** What was unlocked long ago is in the build menu; only the present rank and those to come tell what they bring. */
  function rankTabs(game) {
    return [{ id: 'ranks', label: 'Ranks', render: () =>
        h('ol', { class: 'ranks' }, RANKS.map((r, i) => h('li', { class: i <= game.rank ? 'reached' : i === game.rank + 1 ? 'next' : '' },
          r.win ? icon('crown', 'rank-mark') : icon(i <= game.rank ? 'check' : 'ring', 'rank-mark'),
          h('div', {}, h('b', {}, r.name), i === game.rank && h('span', { class: 'badge' }, 'You are here'), h('p', {}, needs(r), r.reward > 0 && tx` · ${cash(r.reward)} gift`), i >= game.rank && r.unlocks.length > 0 && h('p', { class: 'unlocks' }, r.unlocks.filter(t => allowed(game, t)).map(nameOf).join(', '))))))},
      { id: 'moods', label: 'Moods', render: () => [h('p', { class: 'describe' }, 'Love decides how well people work'),
        h('ul', { class: 'moods' }, MOODS.map(m => h('li', { class: m === game.mood ? 'now' : '' }, h('b', {}, m.name), h('span', {}, m.love ? tx`from ${m.love}%` : 'below that'), h('span', { class: 'times' }, tx`×${m.income} money`))))] }];
  }


  // ---------- start and end ----------
  let title = null;
  function showTitle({ hasSave = false, onContinue: go = onContinue, onNew: start = onNew } = {}) {
    foldNote(); closeToast(); fresh = [];
    title?.remove(); closeBuild(); hidePlacing(); hideFigureMenu();
    const primary = hasSave ? button('btn-rose btn-big', 'Continue', () => go?.(), 'love') : button('btn-rose btn-big', 'Start a new kingdom', () => showNew(start), 'love');
    const others = [hasSave && button('btn-plain title-new', 'Start a new kingdom', () => showNew(start, waits())), shelved().length > 0 && button('btn-plain title-shelf', 'Saved kingdoms', () => rest.showShelf(hasSave ? lastGame : null))].filter(Boolean);
    title = h('section', { class: 'title', tabindex: -1, 'aria-labelledby': 'game-title' },
      h('div', { class: 'sign board' }, h('h1', { id: 'game-title' }, h('span', {}, 'Kingdom '), h('span', { class: 'of-love' }, 'of L', h('span', { class: 'sr' }, 'o'), icon('heart', 'title-heart'), 've'))),
      h('div', { class: 'title-foot' }, !others.length && h('p', { class: 'pitch' }, 'Grow a hamlet into a kingdom of islands where people love to live.'),
        h('div', { class: 'title-actions' }, primary, album().open && button('btn-wood title-town', 'Town of the Day', () => daily.showToday(hasSave), 'heart'), others.length > 0 && h('div', { class: 'title-others' }, others)),
        h('div', { class: 'title-small' }, languageButtons('title-link'), button('title-link', 'Move to another browser', () => showMove(hasSave), 'move'), fair.served && button('title-link', 'World Fair', fair.showFair, 'flags'), account.shown() && button('title-link', 'Online kingdoms', account.show, 'cloud'))));
    root.append(title); root.classList.add('on-title'); layout();
    title.focus({ preventScroll: true });
  }
  function hideTitle() {
    if (!title) return;
    const old = title; title = null; old.inert = true; root.classList.remove('on-title'); layout();
    const gone = old.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: calm() ? 1 : 350, fill: 'forwards' });
    gone ? gone.finished.then(() => old.remove(), () => old.remove()) : old.remove();
    pumpToasts();
  }

  /** People, love and money today, and what else the night brought. */
  const endFacts = (game, news) => [h('dl', { class: 'end-facts' }, [['people', 'People', String(game.population)], ['heart', 'Love', `${lovePercent(game.love)}%`], ['coin', 'Money', cash(game.money)]].map(([i, label, value]) => h('div', {}, icon(i), h('dd', {}, value), h('dt', {}, label)))),
    news.length > 0 && h('ul', { class: 'lines' }, news.map(l => lineItem(l)))];
  /** The morning on which the last of the seven wonders is finished. */
  function showFinale(game) {
    const news = wonLines; wonLines = [];
    foldNote(); closeToast(); closeBuild(); hidePlacing(); hideFigureMenu();
    const dialog = openDialog({
      title: 'Kingdom of the Seven Wonders', cls: 'dialog-end won', dismissible: false,
      body: h('div', { class: 'dialog-body' }, h('div', { class: 'end-wonders' }, game.wonders.list.map(w => thumb(w.type))),
        h('p', { class: 'describe' }, tx`On day ${game.day} the last of the seven was finished. Ships come from every shore to see them, and from today your kingdom carries their name.`),
        h('p', { class: 'describe' }, 'Royal wishes come back every spring. The board now shows the one of this year.'), endFacts(game, news)),
      actions: [{ label: 'Show your kingdom', cls: 'btn-wood', icon: 'guest', run: () => share(game) }, { label: 'Go on', cls: 'btn-rose', icon: 'love', focus: true }],
    });
    if (!calm()) dialog.querySelector('.paper').prepend(confetti(18));
  }

  function showEnd(options) {
    const { won, game, onContinue: go = onContinue } = options, rank = RANKS[game.rank], last = game.rank === RANKS.length - 1, next = RANKS[game.rank + 1], news = won ? wonLines : [];
    const fallen = !won && game.homeLost; // hard: a rival took the home island
    foldNote(); closeToast(); fresh = fresh.filter(e => e.kind !== 'rank');
    closeBuild(); hidePlacing(); hideFigureMenu();
    const dream = won && last && game.wonders?.built < game.wonders?.list.length; // what is left to do after the last crown
    const dialog = openDialog({
      title: fallen ? 'Your home has fallen' : !won ? 'Love has run out' : rank.rivals ? rank.name === 'Crown of Hearts' ? 'The Crown of Hearts is yours' : tx`The ${rank.name} is yours` : rank.islands ? 'You united the Isles of Love' : 'You built the Kingdom of Love', cls: `dialog-end ${won ? 'won' : 'lost'}`, dismissible: false,
      body: h('div', { class: 'dialog-body' }, icon(won ? 'crown' : 'broken', 'end-icon'),
        h('p', { class: 'describe' }, won ? dream ? tx`Songs about day ${game.day} are sung on every shore. One dream is left: the Seven Wonders, each on an island of its own.` : last ? tx`Songs about day ${game.day} are sung on every shore, and life here goes on.` : tx`It took you ${days(game.day)}. ${tx`Next: ${next.name}. ${needs(next)}.`}` : fallen ? tx`On day ${game.day} foreign soldiers took the last of your land. Towers, walls and good friends keep them away.` : tx`Your people packed their things on day ${game.day}. Trees and ponds near houses keep them happy for longer.`),
        won && guide.tale(game, rank.name),
        won && h('p', { class: 'describe' }, 'Every year you may now choose a royal wish and win a keepsake for your town. Look into “Your kingdom”.'),
        won && h('p', { class: 'describe' }, 'And every day a small Town of the Day now waits for you on the title screen.'),
        endFacts(game, news)),
      actions: won
        ? [old.canRetire(game) && { label: 'Retire', cls: 'btn-plain', run: () => retire(game, () => showEnd(options)) }, { label: 'Start a new kingdom', cls: 'btn-plain', run: () => confirmEnd(options) }, dream && { label: 'See the wonders', cls: 'btn-wood', icon: 'tower', run: () => { wonLines = []; go?.(); showKingdom(game, 'wonders'); } }, { label: 'Go on', cls: 'btn-rose', icon: 'love', run: () => { wonLines = []; go?.(); }, focus: true }].filter(Boolean)
        : [...shelved().length ? [{ label: 'Saved kingdoms', cls: 'btn-plain', run: () => rest.showShelf(null, () => showEnd(options)) }] : [], { label: 'Start a new kingdom', cls: 'btn-rose', icon: 'love', run: () => showNew(options.onNew ?? onNew, '', () => showEnd(options)), focus: true }],
    });
    if (won && !calm()) dialog.querySelector('.paper').prepend(confetti(18));
  }
  // Declining to start over after a win leads back to the win screen, so the choice is never lost.
  const confirmEnd = options => showNew(options.onNew ?? onNew, waits(), () => showEnd(options));
  const waits = () => keeps() && 'Your present kingdom then waits for you under "Saved kingdoms".';
  const share = game => showShare(openDialog, game, onShare(), fair.served && (() => fair.showSharing()));
  /** What is chosen here holds for the whole kingdom. note: what becomes of the kingdom there is. leaving: { id, name } of the one that retires now. */
  function showNew(start, note, onBack, leaving) {
    const friends = shelved().filter(k => k.retired && !k.damaged).map(k => ({ id: k.id, name: `${k.name || tr(k.rank || 'A kingdom')} (${tx`year ${k.year}`})` }));
    if (leaving) friends.unshift({ id: leaving.id, name: leaving.name || 'The kingdom you leave' });
    showStarts({ openDialog, viewOf, note, friends, old: leaving?.id, onBack, onStart: start });
  }
  const confetti = n => h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: n }, (_, i) => {
    const s = icon(i % 3 ? 'heart' : 'coin');
    s.style.cssText = `left:${(i * 61.8) % 100}%;animation-delay:${(i * 0.37) % 1.9}s;animation-duration:${2.4 + (i * 0.53) % 1.6}s;--spin:${i % 2 ? 160 : -160}deg`;
    return s;
  }));

  // ---------- build menu: the whole screen, by kind or by search ----------
  let build = null;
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
    closeBuild(); hidePlacing(); hideFigureMenu(); hideAgain();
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
    const self = { update, dialog: openDialog({ title: 'Build', cls: 'dialog-build', onDismiss: () => { build = null; onClose?.(); },
      body: [h('p', { class: 'build-purse' }, icon('coin'), h('span', { class: 'sr' }, 'You have '), purse, icon('people'), hands), h('div', { class: 'build-search-box' }, icon('search'), search, wipe), tablist, said, list] }) };
    build = self;
    select(kinds.some(([id]) => id === openBuild.kind) ? openBuild.kind : 'all');
    // With a keyboard you can type at once; on a touch screen this would bring up the keys over half the menu.
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) search.focus();
  }
  function closeBuild() { if (!build) return; const { dialog } = build; build = null; dialog.shut(); }

  // ---------- a plan: a bar that says what to do, and the buttons beside the plan ----------
  const TAP = matchMedia('(hover: hover) and (pointer: fine)').matches ? 'Click' : 'Tap';
  let placing = null;
  /**
   * onSpots: marks the best places; left out where no place is better than another.
   * words(state, { tap, slim }): all that a plan has to say that builds nothing: { name, status, bad, go, top, undo }. onTop: goes as far as possible at once, offered when top has words. onBack: takes back what it did, offered when undo says so.
   */
  function showPlacing(type, { onConfirm, onTop, onClear, onDone, onSpots, onTurn, words, onBack, rows = false, mode = 'build' } = {}) {
    closeBuild(); hidePlacing(); hideFigureMenu(); hideAgain(); foldNote();
    const slim = compact.matches, inBar = slim || mode === 'fill', moving = mode === 'move', noun = nounOf(type), your = noun.replace(/^an? /, '');
    const name = h('span'), price = h('span'), cost = h('span', { class: 'cost' }, icon('coin'), price), status = h('p', { class: 'placing-status', role: 'status' }), hint = mode === 'build' && guide.hint(lastGame, [type]);
    const spots = onSpots && !TYPES[type].keepsake && button('btn-plain spots-btn', 'Show good spots', () => onSpots(), 'star', { 'aria-pressed': 'false' });
    const turn = onTurn && button('btn-plain spots-btn turn-btn', 'Turn', () => onTurn(), 'turn', { title: 'Turn it the other way round' });
    const back = onBack && button('btn-plain spots-btn', 'Undo', () => onBack(), 'undo');
    const go = button('btn-rose plan-go', '', () => onConfirm?.(), 'check'), top = onTop && button('btn-wood plan-top', '', () => onTop(), 'up'), no = iconButton('plan-no', 'Take the plan away', 'close', () => onClear?.());
    const buttons = h('div', { class: 'plan-buttons', role: 'group', 'aria-label': 'This plan', hidden: true }, !inBar && no, top, go), leave = !slim && button('btn-wood', words ? 'Done' : 'Cancel', () => dismiss());
    const dismiss = () => { hidePlacing(); onDone?.(); };
    const draw = () => {
      const { planned = 0, count = 0, cost: sum, reason, note, drawing, spots: marked, dry = null, swap, place } = placing.state, own = words?.(placing.state, { tap: TAP, slim }), many = planned > 1, amount = planned && (count || !own) ? sum : moving || own ? undefined : priceAt(lastGame, type).price;
      setText(name, own ? own.name : many ? `${count} ${nounOf(type, count !== 1)}` : swap ? tx`Swap: ${nameOf(type)} and ${nameOf(swap)}` : moving ? tx`Move the ${your}` : nameOf(type));
      cost.hidden = !amount || slim && planned > 0; setText(price, cash(amount ?? 0));
      const short = !!reason && planned > 0, orange = dry ? tx`Orange is still dry: ${`${dry} ${dry === 1 ? 'plant' : 'plants'}`}.` : 'No plant is left dry.';
      setText(status, own ? own.status : note || (short ? many && count ? tx`The money lasts for ${count} of ${planned}. ${reason}` : reason
        : drawing ? 'Let go when the row is right. Nothing is built yet.'
        : !planned ? moving ? tx`${TAP} the tile it should move to, or a building to swap places with.` : rows ? [tx`${TAP} the tiles you want, or hold and drag to draw a row.`, TYPES[type].lays && tr('Over an old road you pay the difference.'), dry && orange].filter(Boolean).join(' ') : tx`${TAP} a tile for your ${your}.`
        : !slim && dry !== null ? orange
        : !slim && swap ? 'Costs as much as moving them one after the other.'
        : place ? place : slim ? '' : rows ? tx`Only a plan. ${TAP} more tiles, or a blue one to take it away.` : tx`Only a plan. ${TAP} another tile to move it.`));
      placing.el.classList.toggle('bad', own ? own.bad : !!note || short);
      if (back) back.hidden = !own?.undo;
      if (spots) { spots.hidden = slim && planned > 0; spots.setAttribute('aria-pressed', String(!!marked)); setText(spots.lastElementChild, marked ? 'Hide good spots' : 'Show good spots'); }
      const hide = !planned || !!drawing;
      keys.mark(leave, planned ? '' : 'Esc'); // Escape takes the plan away first
      if (buttons.hidden !== hide) buttons.hidden = hide;
      if (leave && inBar) setText(leave.lastElementChild ?? leave, planned ? 'Cancel' : 'Done');
      const label = own ? own.go : swap ? sum ? tx`Swap for ${cash(sum)}` : 'Swap places' : TYPES[type].keepsake ? moving ? 'Move it here' : 'Place it here'  : TYPES[type].mega ? tx`Begin for ${cash(sum ?? 0)}` : tx`${moving ? 'Move' : 'Build'}${many && count ? ` ${count}` : ''} for ${cash(sum ?? 0)}`;
      setText(go.lastElementChild, label); go.disabled = !count;
      if (top) { top.hidden = !own.top; setText(top.lastElementChild, own.top); }
      placing.w = 0; // measured again when it is moved
    };
    buttons.classList.toggle('raising', Boolean(onTop));
    for (const [b, key] of [[turn, 'turn'], [spots, 'spots'], [back, 'undo'], [go, 'Enter'], [no, 'Esc']]) keys.mark(b, key);
    placing = { inBar, draw, back: () => (placing.state.planned ? onClear?.() : dismiss()), dismiss, buttons, state: {}, at: '', w: 0, el: h('section', { class: 'placing board', 'aria-label': words ? mode === 'fill' ? 'New land' : 'Raise trees' : moving ? tx`Move ${noun}` : tx`Place ${noun}` },
      h('div', { class: 'paper placing-paper' }, thumb(type), h('div', { class: 'placing-text' }, h('b', {}, name, cost), status, hint), h('div', { class: 'placing-actions' }, turn, spots, back, slim ? [buttons, iconButton('plan-cancel', 'Cancel', 'close', () => placing.back())] : [inBar && buttons, leave]))) };
    if (!inBar) root.append(buttons);
    root.append(placing.el); layout(); draw();
    placing.top = placing.el.offsetTop;
  }
  function setPlacing(state) { if (placing) { placing.state = state; placing.draw(); } }
  /** With room to spare the buttons stand under the plan, where they never hide it. Those for new land stay in the bar: the next tile to point at is often right there. Called before every picture; it only measures after a change. */
  function movePlacing(x, y) {
    const p = placing;
    if (!p || p.inBar || p.buttons.hidden || !Number.isFinite(x) || !Number.isFinite(y)) return;
    if (!p.w) { p.w = p.buttons.offsetWidth; p.h = p.buttons.offsetHeight; p.top = p.el.offsetTop; }
    const left = clamp(x - p.w / 2, 8, Math.max(8, innerWidth - p.w - 8)), top = clamp(y + 22, 8, p.top - p.h - 12), at = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
    if (at !== p.at) p.buttons.style.transform = p.at = at;
  }
  function hidePlacing() { if (!placing) return; const { el: bar, buttons } = placing; placing = null; buttons.remove(); drop(bar); }
  /** After building: the way to one more of the same, for some seconds. */
  let againTimer = 0;
  function showAgain(type, run) {
    recent = [type, ...recent.filter(t => t !== type)].slice(0, 5); remember(QUICK, recent); updateQuick(lastGame);
    again.replaceChildren(keys.mark(button('btn-plain', tx`Build another ${nounOf(type).replace(/^an? /, '')}`, () => { hideAgain(); run(); }, 'plus'), 'again'));
    again.hidden = false;
    clearTimeout(againTimer); againTimer = setTimeout(hideAgain, 8000);
  }
  function hideAgain() { clearTimeout(againTimer); again.hidden = true; again.replaceChildren(); }

  // ---------- figure menu ----------
  let menu = null;
  /** at, of: which one of its kind it is. onStep(by): goes to the one before or after; from: the step that led here. */
  function showFigureMenu(game, figure, { at = 1, of = 1, from, onStep, onUpgrade, onRaise, onChoose, onFirst, onInfo, onShips, onSprinkler, onDestroy, onMove, onBetter, onClose } = {}) {
    const where = menu && { x: menu.x, y: menu.y }, t = TYPES[figure.type];
    hideFigureMenu(); hideAgain();
    const name = h('b', { class: 'menu-name' }), level = h('span', { class: 'menu-level' }), life = h('div', { class: 'menu-life' }), limit = h('p', { class: 'menu-limit' }), limitText = h('span');
    limit.append(icon('alert'), icon('coin'), limitText);
    const said = h('p', { class: 'menu-said', role: 'status', hidden: true }), brings = h('p'), next = h('p'), notes = h('div', { class: 'menu-notes' }), facts = h('div', { class: 'menu-facts' }, brings, next, notes), hint = !visited && guide.hint(game, ['dry'], figure);
    const cost = h('small', {}), action = (cls, label, i, run, extra) => h('button', { type: 'button', class: `menu-btn ${cls}`, onclick: () => run?.() }, icon(i), h('span', {}, label), extra);
    const up = action('menu-up', 'Upgrade', 'up', onUpgrade, cost), destroy = t.keepsake ? action('menu-back', 'Take back', 'undo', onDestroy) : action('menu-destroy', t.digs ? 'Dig out' : 'Destroy', 'destroy', onDestroy), choose = action('menu-choose', 'Decide what it becomes', 'star', onChoose);
    const sprinkler = action('', 'Sprinkler', 'drop', onSprinkler), betterCost = h('small'), better = action('menu-better', '', 'up', () => onBetter?.(better.dataset.type), betterCost), betterText = better.querySelector('span:not(.icon)');
    const first = action('', 'Staff first', 'people', () => onFirst?.(!figure.first)); first.title = tr('When there are too few people, this place gets its workers before others.');
    const special = t.mega && mega.buttonsFor(figure, action, () => lastGame);
    const dismiss = () => { hideFigureMenu(); onClose?.(); }, info = action('', 'Info', 'info', onInfo), raise = onRaise && action('', 'Raise trees', 'leaf', onRaise), move = onMove && action('', 'Move', 'move', onMove), shut = iconButton('menu-close', 'Close', 'close', dismiss);
    const many = nounOf(kindOf(figure), true), step = (by, label, cls) => onStep && iconButton(`menu-step ${cls}`, label, 'arrow', () => onStep(by));
    const back = step(-1, tx`The one before, of your ${many}`, 'back'), on = step(1, tx`The next one, of your ${many}`, '');
    const box = h('section', { class: 'figure-menu board', 'aria-label': nameOf(figure) },
      h('div', { class: 'menu-head' }, h('div', { class: 'menu-title' }, name, level), back, on, shut), life, limit, said, facts, hint,
      visited ? h('div', { class: 'menu-rows' }, h('div', { class: 'menu-row' }, info)) : h('div', { class: 'menu-rows' }, choose, h('div', { class: 'menu-row' }, special?.list, up, better, raise, first, onShips && action('', 'Ships', 'ship', onShips), figure.type === 'Plaza' && action('', 'Festival', 'flags', () => showFestival(lastGame)), figure.type === 'Barracks' && action('', 'Army', 'shield', () => showArmy(lastGame)), figure.type === 'Bank' && action('', 'Loan', 'coin', () => showKingdom(lastGame, 'bank')), info),
        h('div', { class: 'menu-row menu-more' }, sprinkler, move, destroy)));
    for (const [b, key] of [[up, 'upgrade'], [better, 'upgrade'], [choose, 'choose'], [first, 'first'], [raise, 'raise'], [move, 'move'], [destroy, 'destroy'], [info, 'info'], [back, 'before'], [on, 'after'], [shut, 'Esc']]) keys.mark(b, key);
    const update = g => {
      const info = g.upgradeInfo(figure), held = limitOf(g, figure, info), made = g.production(figure), open = g.choosing && t.paths && figure.level > 3 && !figure.path, way = figure.path && tr(t.paths.find(p => p.id === figure.path).name);
      const short = !held && !info.ok && savesFor(g, figure) && cash(Math.ceil(info.cost - g.money));
      setText(limitText, short ? tx`${short} short. Saving up.` : held); limit.hidden = !held && !short; limit.classList.toggle('saves', Boolean(short));
      sprinkler.hidden = !onSprinkler || !g.sprinklerAt(figure.x, figure.y);
      setText(name, nameOf(figure)); setText(level, [t.mega ? mega.stateOf(figure) : t.noLevels ? '' : tx`Level ${figure.level}`, of > 1 && tx`${at} of ${of}`, way].filter(Boolean).join(' · '));
      const now = gainText(made.money * g.incomeFactor, made.love), more = info.cost !== undefined && gainText(info.gain.money, info.gain.love), room = info.gain?.people;
      setText(brings, now ? tx`Brings ${now} a day` : ''); brings.hidden = !now;
      setText(next, info.cost === undefined ? t.noLevels || t.selfGrows ? '' : 'Highest level' : figure.level === 3 && t.paths && g.choosing ? 'Level 4: you choose what it becomes' : tx`Level ${figure.level + 1}: ${[more && tx`${more} a day`, room > 0 && tx`room for ${room} more`, figure.type === 'Bank' && tx`it lends ${days(lendsOf({ level: figure.level + 1 }).days)} of income`].filter(Boolean).join(', ') || 'no more income here'}${info.payback ? tx`, paid back in ${days(info.payback)}` : ''}.${info.perk ? ` ${tr(info.perk)}` : ''}`);
      // A road is not raised but built over, one tile or a whole row at a time.
      const road = figure.type === 'Road' ? BETTER_ROADS.find(b => TYPES[b].lays === figure.level + 1 && g.unlocked(b)) : null;
      better.hidden = !road;
      first.hidden = !g.jobsOf(figure) || !g.crews && !figure.first; first.setAttribute('aria-pressed', String(Boolean(figure.first))); // while everybody has work there is nothing to choose
      if (road) { better.dataset.type = road; setText(next, tx`Next level: ${nameOf(road)}. You build it over this one, from the build menu.`); setText(betterText, nameOf(road)); setText(betterCost, cash(g.price(road, figure.x, figure.y))); }
      next.hidden = visited || !next.textContent; if (visited) limit.hidden = true;
      const told = notesOf(g, figure).filter(n => n.cls !== 'later'); // what is not there yet is told in the info dialog
      notes.replaceChildren(...told.map(n => h('p', { class: `menu-note ${n.cls}` }, icon(n.icon), h('span', {}, h('b', {}, n.label, ': '), n.value, n.hint && h('span', { class: n.value ? 'menu-hint' : '' }, n.value && '. ', n.hint)))));
      notes.hidden = !told.length; facts.hidden = brings.hidden && next.hidden && notes.hidden;
      choose.hidden = !open; special?.update(g);
      up.hidden = info.cost === undefined; // no next level at all
      if (!up.hidden) { setText(cost, cash(info.cost)); up.classList.toggle('blocked', !info.ok); short ? up.setAttribute('aria-pressed', 'true') : up.removeAttribute('aria-pressed'); up.title = tr(info.reason || ''); }
      destroy.hidden = !g.destroyInfo(figure);
      life.hidden = !t.maxLife;
      if (t.maxLife) life.replaceChildren(lifeMeter(g, figure), h('span', {}, tx`${dec(figure.life)} of ${g.maxLife(figure)}`), ...(g.watered(figure) ? [icon('drop')] : []));
    };
    menu = { figure, update, dismiss, said, el: box, x: where?.x ?? (compact.matches ? 0 : innerWidth / 2), y: where?.y ?? (compact.matches ? 0 : innerHeight / 2), w: 0, h: 0 };
    if (compact.matches) foldNote(true); // no room for both
    update(game); root.append(box); layout();
    menu.sizes = new ResizeObserver(() => { if (menu?.el !== box) return; menu.w = box.offsetWidth; menu.h = box.offsetHeight; root.style.setProperty('--sheet', menu.h + 'px'); moveFigureMenu(menu.x, menu.y); });
    menu.sizes.observe(box);
    if (!compact.matches) { menu.w = box.offsetWidth; menu.h = box.offsetHeight; menu.clear = clearOf(); } // a sheet has its place already
    moveFigureMenu(menu.x, menu.y);
    if (from) (from < 0 ? back : on)?.focus({ preventScroll: true });
  }
  /** Says in the menu what an upgrade brought. The menu stays open for the next one. */
  function tellUpgrade(figure, { money, love, people: room = 0 }) {
    if (menu?.figure !== figure) return;
    const got = [gainText(money, love) && tx`${gainText(money, love)} a day`, room > 0 && tx`room for ${room} more`].filter(Boolean).join(', ');
    menu.said.replaceChildren(icon('check'), h('span', {}, tx`Now level ${figure.level}${got ? `: ${got}` : ''}`)); menu.said.hidden = false;
  }
  /** Where the menu of a building may lie on a large screen: right of the board, below the tools, and below the notices where it reaches them. */
  function clearOf() {
    const rect = el => el.getBoundingClientRect(), notices = [...side.children].filter(c => c.offsetHeight).map(rect);
    return { edge: Math.round(rect(root.querySelector('.hud')).right) + 12, tools: Math.round(rect(root.querySelector('.tools')).bottom) + 12, side: Math.min(...notices.map(r => r.left)) - 8, notices: Math.round(Math.max(0, ...notices.map(r => r.bottom))) + 10 };
  }
  // Runs every frame: sizes are cached so nothing here forces a layout.
  function moveFigureMenu(x, y) {
    if (!menu || !Number.isFinite(x) || !Number.isFinite(y)) return;
    menu.x = x; menu.y = y;
    if (compact.matches) { if (menu.last !== 'none') menu.el.style.transform = menu.last = 'none'; return; } // on a small screen it is a sheet at the bottom; innerWidth alone would force a layout
    const { edge, tools, side, notices } = menu.clear, left = clamp(x - menu.w / 2, edge, Math.max(edge, innerWidth - menu.w - 8)), top = left + menu.w > side ? notices : tools, low = innerHeight - menu.h - actionsTop, up = clamp(y - menu.h - 14, Math.min(top, Math.max(10, low)), Math.max(top, low));
    const transform = `translate3d(${Math.round(left)}px, ${Math.round(up)}px, 0)`;
    if (transform !== menu.last) menu.el.style.transform = menu.last = transform;
  }
  function hideFigureMenu() { if (!menu) return; const { el: panel, sizes } = menu; sizes?.disconnect(); menu = null; drop(panel); }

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
      season: () => ({ text: tx`${(e.season?.name ?? lastGame?.season?.name) || 'A new season'} has begun`, weight: 1 }),
      visitor: () => ({ text: tx`${e.visitor?.name ?? 'A visitor'} is waiting for you`, weight: 1 }),
    }[e.kind]?.();
    return told || e.text ? { ...base, ...told, ...(e.text && { text: e.text }) } : null;
  }
  const lineIcon = l => icon(l.kind === 'wish' && l.tone === 'bad' ? 'broken' : ICONS[l.icon] ? l.icon : LINE_ICONS[l.kind] ?? (l.tone === 'bad' ? 'alert' : l.tone === 'good' ? 'check' : 'dot'));
  // Amounts already named in the words are not said twice.
  const amounts = l => [l.money && !/\$/.test(l.text) ? h('span', { class: `reward ${tone(l.money)}` }, signedCash(l.money)) : null, l.love && !/%/.test(l.text) ? h('span', { class: `reward ${tone(l.love)}` }, icon(l.love < 0 ? 'broken' : 'heart'), signedLove(l.love)) : null];
  const goThere = l => { const land = LANDS.find(o => o.name === (l.land?.name ?? l.land)); return land && land !== LANDS[0] && h('button', { type: 'button', class: 'link', onclick: () => { closeToast(); foldNote(); panel?.dialog.shut(); onVisit?.(land); } }, 'Look'); };
  const lineItem = (l, more) => h('li', { class: `line line-${l.tone ?? 'plain'}` }, lineIcon(l), h('span', {}, l.text, more && l.detail && `: ${tr(l.detail).toLowerCase()}`, amounts(l), l.watch && h('button', { type: 'button', class: 'link', onclick: () => { closeToast(); foldNote(); panel?.dialog.shut(); l.watch(); } }, 'Watch'), more && goThere(l)));
  const dayLine = r => h('p', { class: 'day-line' }, icon('coin'), h('b', { class: tone(r.money) }, signedCash(r.money)), icon('heart'), h('b', { class: tone(r.love) }, signedLove(r.love)));

  // The journal is a convenience like the sound setting, so it lives in browser storage beside the save, not in it.
  const JOURNAL = 'kingdom-of-love-journal', KEPT = 20;
  let journal = [];
  if (!town) try { const kept = JSON.parse(localStorage.getItem(JOURNAL)); if (Array.isArray(kept)) journal = kept.filter(r => r && Number.isFinite(r.day) && Array.isArray(r.lines)); } catch { /* private window or damaged */ }
  const keepJournal = () => { if (!town) try { localStorage.setItem(JOURNAL, JSON.stringify(journal)); } catch { /* private window */ } };
  const clearJournal = () => { journal = []; keepJournal(); journalButton.classList.remove('calls'); };

  let note = null, noteTimer = 0, wonLines = [];
  // What the report tells under another name; anything else an event says is told only once by its words.
  const TOLD = { settled: 'ship', cruise: 'ship', storm: 'storm', expired: 'wish', season: 'season', visitor: 'visitor', lost: 'lost', raided: 'battle', invaded: 'battle', defended: 'battle' };
  /** After a night: exactly one quiet note, or the card of a new rank with the same lines in it, or the page that ends a year. Everything goes into the journal. */
  function showReport(report, events = []) {
    const told = report.lines ?? [], lines = [...told, ...events.filter(e => !['won', 'wonders', 'lost', 'left'].includes(e.kind) && !told.some(l => l.kind === (TOLD[e.kind] ?? e.kind) || l.text === e.text)).map(lineOf).filter(Boolean)].sort((a, b) => (b.weight ?? 1) - (a.weight ?? 1));
    foldNote(); closeToast();
    journal = [{ day: report.day, season: report.season?.name ?? report.season, money: report.money, love: report.love, population: report.population, lines: lines.map(({ kind, text, tone, weight, money, love, land, detail, watch }) => ({ kind, text, tone, weight, money, love, land: land?.name ?? land, detail, watch })) }, // to watch a battle again is not kept with the journal
      ...journal.filter(r => r.day < report.day)].slice(0, KEPT);
    keepJournal();
    if (lines.some(l => l.tone === 'bad' && (l.weight ?? 1) >= 2)) journalButton.classList.add('calls');
    const rank = events.find(e => e.kind === 'rank');
    if (events.some(e => ['won', 'wonders'].includes(e.kind))) { wonLines = lines.slice(0, 3); return; }
    if (events.some(e => e.kind === 'lost')) return; // the end screen tells it
    // Small everyday things are for the journal, and a visitor who just came already has a chip of their own.
    const news = lines.filter(l => ((l.weight ?? 1) > 1 || l.kind === 'wish') && l.kind !== 'rank' && !(l.kind === 'visitor' && lastGame?.visitor && l.text.includes(tr(lastGame.visitor.name))));
    if (report.past) return rest.showYear(lastGame, report.past, report.picture, () => rank && showRankCard(rank, news.slice(0, 3), report)); // the rest is in the journal
    if (rank) return showRankCard(rank, news.slice(0, 3), report);
    const left = news.length - 3, hint = guide.hint(lastGame, ['love', 'workers', 'autumn', 'bonus']);
    note = h('section', { class: `note ${report.newSeason ? 'note-season' : ''}`, 'aria-label': tx`Morning of day ${dayNo(report.day)}` },
      h('div', { class: 'note-head' }, h('b', {}, report.newSeason && lastGame?.season ? tx`${lastGame.season.name} begins` : 'Good morning'), iconButton('note-close', 'Put it in the journal', 'close', () => foldNote(true))),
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

  // Toasts answer what the player just did. What happens at once becomes one card, and a newer card takes the place of an older one.
  let fresh = [], showing = null;
  function toast(event) {
    if (!event || ['won', 'wonders', 'lost'].includes(event.kind)) return;
    if (!fresh.length) setTimeout(pumpToasts, 0);
    fresh.push(event);
  }
  function pumpToasts() {
    if (!fresh.length || title || (dialogs.size && !panel)) return; // tried again when the dialog closes
    const rank = fresh.find(e => e.kind === 'rank');
    if (rank && panel) return;
    const lines = fresh.filter(e => e !== rank).map(lineOf).filter(Boolean);
    fresh = [];
    if (rank) return showRankCard(rank, lines);
    if (!lines.length) return;
    const news = lines.filter(l => l.kind !== 'deal'); // the trade page says that itself
    if (panel) return news.length && panel.say(news.map(l => tr(l.text).replace(/[^.!?]$/, '$&.')).join(' '));
    const [first, ...rest] = lines;
    showCard(`toast-${first.kind}`, [lineIcon(first), h('div', {}, h('p', { class: 'toast-title' }, first.text), h('p', { class: 'toast-line' }, first.detail && h('span', {}, first.detail), amounts(first), goThere(first)), rest.length > 0 && h('ul', { class: 'lines' }, rest.slice(0, 3).map(l => lineItem(l))))], 4200 + rest.length * 1200);
  }
  function showRankCard(event, lines, report) {
    const rank = RANKS.find(r => r.name === event.rank), tale = guide.tale(lastGame, event.rank);
    showCard('toast-rank', [!calm() && confetti(12), icon('crown', 'toast-crown'), h('p', { class: 'toast-kicker' }, 'Your kingdom is now a'), h('p', { class: 'toast-title' }, event.rank),
      event.reward > 0 && h('p', { class: 'toast-gift' }, icon('coin'), tx`${signedCash(event.reward)} gift`), tale,
      rank?.unlocks.length > 0 && h('div', { class: 'toast-unlocks' }, h('p', {}, 'You can now build'), h('ul', {}, rank.unlocks.filter(t => allowed(lastGame, t)).map(type => h('li', {}, thumb(type), h('span', {}, nameOf(type)))))),
      (report || lines.length > 0) && h('div', { class: 'toast-day' }, report && dayLine(report), h('ul', { class: 'lines' }, lines.map(l => lineItem(l))))], tale ? 16000 : 9000);
  }
  let cardTimer = 0;
  const closeToast = () => { clearTimeout(cardTimer); showing?.remove(); showing = null; };
  function showCard(cls, content, time) {
    closeToast();
    const box = showing = h('div', { class: `toast ${cls} board` }, h('div', { class: 'paper' }, content), iconButton('toast-close', 'Close', 'close', closeToast));
    toasts.append(box);
    const start = t => { clearTimeout(cardTimer); cardTimer = setTimeout(() => showing === box && closeToast(), t); };
    start(time);
    for (const e of ['pointerenter', 'focusin']) box.addEventListener(e, () => clearTimeout(cardTimer));
    for (const e of ['pointerleave', 'focusout']) box.addEventListener(e, () => start(1800));
  }

  /** Says what is gone, with the way back. It leaves as soon as another step is the last one. */
  let undoCard = null;
  function showUndo(text) {
    if (!lastGame.undoable) return;
    showCard('toast-undo', [h('p', { class: 'toast-title' }, text), button('btn-wood btn-small', 'Undo', () => { closeToast(); onUndo?.(); }, 'undo')], 6000);
    undoCard = { box: showing, count: lastGame.undoable.count };
  }

  // ---------- words over the board ----------
  // Called every frame: elements are reused, words change only when they differ, and moving is a transform.
  function pool(cls, most, look, apart) {
    const used = [];
    return list => {
      const n = Math.min(list.length, most);
      for (let i = 0; i < n; i++) {
        const o = list[i];
        let p = used[i];
        if (!p) { p = used[i] = { el: h('span', { class: cls }), x: NaN, y: NaN, on: true, text: null, kind: null }; tips.append(p.el); }
        const x = Math.round(o.x), y = Math.round(o.y);
        if (p.text !== o.text || p.kind !== (o.kind ?? o.good)) { p.text = o.text; p.kind = o.kind ?? o.good; p.w = apart && 28 + String(tr(o.text)).length * 9; look(p.el, o); }
        if (p.x !== x || p.y !== y) { p.x = x; p.y = y; p.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`; }
        // One label on top of another reads as neither: the later one steps back.
        let on = true;
        if (apart) for (let k = 0; k < i && on; k++) on = !used[k].on || Math.abs(used[k].x - x) > (used[k].w + p.w) / 2 || Math.abs(used[k].y - y) > apart;
        if (p.on !== on) { p.on = on; p.el.style.display = on ? '' : 'none'; }
      }
      for (let i = n; i < used.length; i++) if (used[i].on) { used[i].on = false; used[i].el.style.display = 'none'; }
    };
  }
  /** What a figure reaches: [{ x, y, text, good }]. Above 40 they would only hide each other, so the rest stay away. */
  const setLabels = pool('reach-label', 40, (e, o) => { const truffles = o.kind === 'truffles'; e.className = `reach-label ${o.good ? '' : 'bad'} ${truffles ? 'truffles' : ''}`; e.replaceChildren(...truffles ? [icon('truffle')] : [], tr(o.text)); }, 24);
  const signs = new Map(); // land -> its name on the map: { el, text, kind, w }
  /** The names on the map: [{ land, text, kind: 'home' | 'mine' | 'other', x, y }], those that matter most first. A tap reaches the canvas below, see nameAt(); the keyboard presses them. */
  function setNames(list) {
    const here = new Set(list.map(n => n.land)), kept = [];
    for (const [land, s] of signs) if (!here.has(land)) { s.el.remove(); signs.delete(land); }
    for (const { land, text, kind, x, y } of list) {
      let s = signs.get(land);
      if (!s) { s = { el: h('button', { type: 'button', onclick: () => onVisit(land) }) }; signs.set(land, s); mapNames.append(s.el); }
      if (s.text !== text || s.kind !== kind) { Object.assign(s, { text, kind }); s.el.className = `map-name ${kind}`; s.el.replaceChildren(...kind === 'home' ? [icon('home')] : [], tr(text)); s.el.hidden = false; s.w = s.el.offsetWidth; }
      // On the island, or else a little above or below it.
      const near = clamp(x, s.w / 2 + 6, innerWidth - s.w / 2 - 6), spots = [0, 28, -28].map(by => ({ x: Math.round(near), y: Math.round(y + by), w: s.w })), room = spots.find(at => kept.every(k => Math.abs(k.y - at.y) > 26 || Math.abs(k.x - at.x) > (k.w + at.w) / 2 + 4)), at = room ?? spots[0], free = Boolean(room);
      if (free) kept.push(at);
      if (s.el.hidden === free) s.el.hidden = !free;
      const move = `translate3d(${at.x}px, ${at.y}px, 0) translate(-50%, -50%)`;
      if (s.move !== move) s.el.style.transform = s.move = move;
    }
  }
  /** The land whose name is at a point of the screen, or undefined. */
  const nameAt = (x, y) => [...signs].find(([, { el }]) => { if (el.hidden) return false; const r = el.getBoundingClientRect(); return x > r.left - 6 && x < r.right + 6 && y > r.top - 6 && y < r.bottom + 6; })?.[0];
  const setMap = on => mapButton.setAttribute('aria-pressed', String(on));

  // Open dialogs handle Escape themselves, except panels, which go back a page; below them the newest panel goes first.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
    if (panel && [...dialogs].at(-1) === panel.dialog) { e.preventDefault(); if (!e.repeat) panel.back(); return; } // held down it would go through all pages at once
    if (isModal()) return;
    if (placing?.state.drawing) return; // Escape gives up the row first
    if (placing) { e.preventDefault(); placing.back(); } else if (menu) { e.preventDefault(); menu.dismiss(); } else showing ? closeToast() : foldNote(true);
  });

  return { ...rest, ...battle, pops, setPops, setBattles, showPerson: folk.showPerson, askStage: mega.askStage, updatePrices: () => { if (lastGame && !visited) { updateQuick(lastGame); placing?.draw(); } }, showStory: guide.showStory, showTown: daily.showAbout, showTownEnd: daily.showEnd, showOld: old.showOld, showMove, clearJournal, afterBack, askBring, showBadLink, showMissing: then => fair.showMissing(then, leaveWords), showNotKept, refresh, setBusy, setSound, setSaver, showTitle, hideTitle, openBuild, closeBuild, showPlacing, setPlacing, movePlacing, hidePlacing, showAgain, showChoice, showAdvice, tellUpgrade, showFigureMenu, moveFigureMenu, hideFigureMenu, showInfo, toggleSaving, showDestroy,
    showKingdom, showGoals, showArmy, showSea, showRivals, showVisitor, showJournal, showReport, setLabels, setNames, nameAt, setMap, toast, showEnd, showFinale, isModal, sheet: () => compact.matches, setArrows: watch.setArrows, coversWorld: () => !!build };
}
