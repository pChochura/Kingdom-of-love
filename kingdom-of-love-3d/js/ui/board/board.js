// The board: money, people, love, goals, wish and season, and the round through the whole interface after every change.
import { tr, tx } from '../../language/lang.js';
import { DAYS } from '../../rules/daily/daily.js';
import { DEEDS, RANKS } from '../../rules/game.js';
import { missingOf } from '../../rules/kingdom.js';
import { town } from '../../saves/town.js';
import { visited } from '../../saves/visit.js';
import { ICONS, cash, clamp, days, h, icon, iconButton, lovePercent, num, percent, rewardParts, setText, signedCash, signedLove, tone, wishText } from '../dom.js';
import { createNeeds } from './needs.js';
import { typed } from '../pages/share.js';
import { createWonders } from '../pages/wonders.js';

/** The board with money, people and love, and all that is told anew after every change. */
export function addBoard(ui) {
  const { onVisit, onQuick, onSave, onGoal, onAdvice, onFollow, root, compact, dayNo, thumb, meter, bump, pageLink, orderButton } = ui;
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
  const rankButton = h('button', { type: 'button', class: 'rank-btn', title: 'Ranks and moods', onclick: () => ui.lastGame && ui.showRanks(ui.lastGame) }, el.rank, icon('info', 'rank-info'));
  const seasonIcon = icon('spring');
  const seasonButton = h('button', { type: 'button', class: 'season', onclick: () => ui.lastGame && ui.showSeasons(ui.lastGame) }, seasonIcon, el.season, el.day);
  const weatherIcon = icon('w-fair'), weatherName = h('span', { class: 'weather-name' }), weatherNext = h('span', { class: 'day weather-next' });
  const weatherButton = h('button', { type: 'button', class: 'season weather', hidden: true, onclick: () => ui.lastGame && ui.showForecast(ui.lastGame) }, weatherIcon, weatherName, weatherNext);
  const shortHands = h('p', { class: 'short-hands', hidden: true }), missing = h('p', { class: 'short-hands', hidden: true }), owed = h('p', { class: 'short-hands', hidden: true }), hunger = h('p', { class: 'short-hands', hidden: true });
  const wishNote = h('section', { class: 'wish', 'aria-label': 'Wish of the people', hidden: true },
    h('div', { class: 'wish-head' }, h('span', { class: 'wish-label' }, 'The people wish'), el.wishDays),
    el.wishText, h('div', { class: 'wish-row' }, wishBar.el, el.wishCount), el.wishReward);
  const goalText = h('span'), goalState = h('small');
  const goalLine = h('div', { class: 'saving', hidden: true }, h('button', { type: 'button', class: 'saving-go', title: 'Go there', onclick: () => onGoal?.() }, icon('coin'), h('span', {}, goalText, goalState)), iconButton('saving-stop', 'Stop saving for this', 'close', () => onSave?.(null)));
  const wonders = createWonders({ thumb, pageLink: (...a) => pageLink(...a), orderButton: (...a) => orderButton(...a), royalWish: game => ui.reign.onBoard(game), onOpen: id => ui.lastGame && ui.showKingdom(ui.lastGame, id), onFollow, onGo: goToWonder });
  /** To what has to be done next for a wonder: its building site, a place for it, or the ships that find an island. */
  function goToWonder({ type, state, figure, land, by }) {
    if (!figure && !land) return ui.showSea(ui.lastGame, state === 'secret' && ui.lastGame.storm ? 'storm' : 'land');
    ui.panel?.dialog.shut(); ui.menu?.dismiss();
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

  let seen = null;
  function refresh(game) {
    ui.lastGame = game;
    if (town) { ui.daily.refresh(game); setText(ui.nextButton.querySelector('.icon + span'), `${tr(game.townDay === DAYS ? 'Finish' : 'Next day')} ${game.townDay}/${DAYS}`); }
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
    ui.showWeather(game);
    el.moneyDay.className = `delta ${tone(game.comingIn)}`;
    el.money.classList.toggle('loss', game.money < 0);
    const debt = ui.taxes.owed(game); owed.hidden = !debt; if (debt) setText(owed, debt);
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
    setText(ui.goalsCount, `${game.done.length}/${DEEDS.length}`);
    ui.kingdomButton.classList.toggle('calls', ui.reign.calls(game)); ui.seaButton.classList.toggle('calls', game.freeShips > 0 || Boolean(game.storm?.asks || game.clockOffer?.ok)); ui.kingdomsButton.classList.toggle('calls', game.rivals.threats.length > 0);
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
    if (visited) { wishNote.hidden = goalLine.hidden = missing.hidden = owed.hidden = hunger.hidden = true; ui.host.replaceChildren(typed(ui.nameOfHost(game))); } else ui.updateChips(game);
    ui.build?.update(game);
    ui.updateQuick(game);
    ui.updateTonight(game);
    ui.guide.refresh(game);
    ui.updateUndo(game);
    ui.placing?.draw();
    if (ui.menu) game.figures.includes(ui.menu.figure) ? ui.menu.update(game) : ui.hideFigureMenu();
    ui.panel?.update();
    ui.watch.refresh(game);
  }
  Object.assign(ui, { weatherIcon, weatherName, weatherNext, weatherButton, wishNote, wonders, openBoard, hudBoard, refresh });
}
