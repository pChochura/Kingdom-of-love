// What the player does on the map. One thing at a time (`mode`): a selected figure, planning something new, planning to move a figure, or choosing trees to raise.
// Nothing is planned until the player taps a tile, and nothing is built until the plan is confirmed.
import { TYPES, SIZE, landAt } from '../../rules/game.js';
import { laid, kindOf, isTree, WATER, spanOf, tilesOf, middleOf, canTurn, canMove } from '../../rules/kingdom.js';
import { COLOURS } from '../../world/ground.js';
import { raiseWords } from './raise.js';
import { BETTER_ROADS } from '../dom.js';
import { placeWords } from '../pages/mega.js';
import { landWords } from '../pages/land-words.js';

const HALF = (SIZE - 1) / 2, HOLD = 350, SLOW = 600, SLACK = 8; // ms until a press is long, ms until it is no tap any more, pixels it may tremble
const JOINS = ['Road', ...BETTER_ROADS, 'Canal', 'Wall']; // these only join their neighbours: no place is better than another
const ROWS = [...JOINS, 'Tree', 'Conifer', 'Cherry', 'Walnut', 'Wheat', 'Clover', 'Wildflowers', 'Heather', 'Pasture', 'Sprinkler']; // these are planned many at a time
const CROWN = 0.35; // how high above the ground a finger points that draws over trees, in tiles
const keyOf = t => t.x + ',' + t.y;
const same = (a, b) => Boolean(a && b) && a.x === b.x && a.y === b.y;

/** The tiles from a to b, side by side without a gap; without a itself. */
function line(a, b) {
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y), out = [];
  for (let { x, y } = a, i = 0, j = 0; i + j < dx + dy;) {
    if ((2 * i + 1) * dy < (2 * j + 1) * dx) { x += Math.sign(b.x - a.x); i++; } else { y += Math.sign(b.y - a.y); j++; }
    out.push({ x, y });
  }
  return out;
}
/** Adds the way to a tile. Going back takes tiles away again; coming round to an early one closes a ring. */
function walkTo(walk, to) {
  for (const t of line(walk[walk.length - 1], to)) {
    const early = Math.max(0, walk.length - 4), back = walk.findIndex((w, i) => i >= early && same(w, t));
    if (back < 0) walk.push(t); else walk.length = back + 1;
  }
}

/**
 * game(): the kingdom played now. busy(): the night is running. changed(): call after every change.
 * pick(x, y): { figure, tile, island } under a point of the screen, tileAt(x, y, height): only the tile, on land or not; height: seen that far above the ground. covered(x, y): a panel is there.
 * showPlans(figures, blocked): draws figures that do not stand yet, blocked: in red, as they cannot stand there. showLand(on, tiles, sea): sea: land is made, so the borders on the water stand out; the lines between the tiles that can be built on, without the wild plants on some of them. scaleOf(f, scale): sizes the body a figure of the kingdom has.
 * onMap(): only the islands are in view, and a tap goes to one of them, or on its name tells about it: toLand(x, y).
 * onPop(x, y): whether a note over the town was there, which has done what it does.
 * onPerson(x, y): the same for somebody of the town. Buildings, plants and ground to build on come first, but not roads: people walk there.
 * looking: figures can only be selected, nothing can be planned or changed.
 * onLooked(): the player has seen what a house touches, and closed its menu. inView(tile): on the screen and not behind a panel. flyTo(x, z): the camera.
 */
export function createTools({ canvas, controls, figures3D, influence, ground, ui, game, busy, changed, play, covered, pick, tileAt, showPlans, scaleOf, showLand, inView, flyTo, onMap, toLand, onLooked, onPop, onPerson, looking = false }) {
  // { kind: 'figure', figure } | { kind: 'place' | 'move', type, level, tiles, note, best, figure?, turned? }: tiles: the plan, best: the good spots while they are shown;
  // for a large building a tile is { x, y, turned? }, its first one, and turned which way round the next one goes
  // | { kind: 'raise', type, tiles, note, done }: tiles: where the chosen trees stand, done: what the last pass came to, { count, left }
  // | { kind: 'fill', type, tiles, note }: tiles: water that is to become land; type: only for the size of a tile
  let mode = null;
  let looked = null; // a house whose menu is open: a new player learns to read the map with it
  let stroke = null; // { id, to, walk, moved, dirty }: a row that is being drawn
  const filling = () => mode?.kind === 'fill', raising = () => mode?.kind === 'raise', trees = () => game().figures.filter(isTree);
  const holding = () => mode?.kind === 'place' || mode?.kind === 'move' || raising() || filling();
  const inRows = () => raising() || filling() || mode?.kind === 'place' && ROWS.includes(mode.type);
  const own = f => Boolean(f) && game().figures.includes(f);

  /** Ends whatever goes on. */
  function stop() {
    const was = mode; mode = stroke = null;
    ground.spots(); ground.tiles(); ground.ways(); influence.hide(); figures3D.highlight();
    if (was?.kind === 'figure') ui.hideFigureMenu();
    if (was?.figure === looked && looked) { looked = null; onLooked(); }
    if (was?.tiles) { veil(); showPlans([]); showLand(false); ui.hidePlacing(); }
  }
  /** What would make way, a plant, an old road or two that swap, is out of sight while a model stands on its tile. */
  let veiled = new Set();
  function veil(figures = []) {
    const old = new Set(figures);
    for (const f of veiled) if (!old.has(f)) scaleOf(f, 1);
    for (const f of old) scaleOf(f, 0);
    veiled = old;
  }
  /** Asks something as if other figures stood in the kingdom. */
  function pretend(figures, ask) {
    const g = game(), real = g.figures;
    g.figures = figures;
    try { return ask(); } finally { g.figures = real; }
  }
  function undo() {
    if (looking) return;
    if (stroke) return giveUp();
    if (!game().undo()) return play('error');
    if (raising()) mode.done = null;
    play('cancel'); changed();
  }

  // ---- One figure
  /** The ways of goods to a figure and from it, or over it when it is a road: [[[x, y], ...]]. f stands in the kingdom, or is asked about as if it did; coverage: what the rules say about it. */
  // From deep inside a forest the way begins where the road touches it.
  const beside = (f, [x, y]) => tilesOf(f).filter(([i, j]) => Math.abs(i - x) + Math.abs(j - y) === 1).slice(0, 1);
  function waysOf(f, { targets }) {
    const g = game(), sent = targets.filter(t => t.path), way = (from, path, to) => [...beside(from, path[0]), ...path, ...beside(to, path.at(-1))];
    if (!sent.length) return [];
    if (f.type === 'Road') return sent.flatMap(({ figure: o }) => g.deliveries(o).filter(d => d.path.some(([x, y]) => x === f.x && y === f.y)).map(d => way(d.figure, d.path, o)));
    const mine = new Set(g.deliveries(f).map(d => d.figure));
    return sent.map(({ figure: o, path }) => mine.has(o) ? way(o, path, f) : way(f, path, o));
  }
  function showInfluence(f) {
    const more = f.level < TYPES[f.type].cost.length, coverage = game().coverage(f);
    ground.ways(waysOf(f, coverage));
    ground.tiles(game().deliveryRoom(f).roads.map(([x, y]) => ({ x, y, look: 'way' }))); // where its carts can load
    influence.show(coverage, { x: f.x, y: f.y, span: spanOf(f), next: more ? game().coverage({ ...f, level: f.level + 1 }) : null });
  }
  /** All figures of a kind in the order the arrows of the menu go through them: land by land, row by row. */
  const kin = f => { const land = o => game().lands.indexOf(landAt(o.x, o.y).name), kind = kindOf(f); return game().figures.filter(o => kindOf(o) === kind).sort((a, b) => land(a) - land(b) || a.y - b.y || a.x - b.x); };
  /** from: the arrow that led here, so that it can be pressed again. */
  function select(f, from) {
    stop();
    if (f.type === 'House') looked = f;
    mode = { kind: 'figure', figure: f };
    play('select');
    const all = kin(f), step = by => { const next = all[(all.indexOf(f) + by + all.length) % all.length]; if (own(next)) visit(next, by); };
    const look = { at: all.indexOf(f) + 1, of: all.length, onStep: all.length > 1 ? step : undefined, from, onInfo: () => ui.showInfo(game(), f, true), onClose: stop };
    game().batch(() => { showInfluence(f); ui.showFigureMenu(game(), f, looking ? look : {
      ...look, onUpgrade: () => upgrade(f), onSprinkler: f.type === 'Sprinkler' ? undefined : () => { const s = game().sprinklerAt(f.x, f.y); if (s) select(s); },
      onRaise: isTree(f) && trees().length > 1 ? () => { if (!busy()) startRaising(f); } : undefined,
      onFirst: on => { if (busy() || !game().staffFirst(f, on)) return play('error'); play('select'); changed(); },
      onChoose: () => ui.showChoice(game(), f, path => { if (!game().choose(f, path)) return play('error'); play('upgrade'); changed(); }),
      onShips: TYPES[f.type].ships && (() => ui.showSea(game())),
      onDestroy: () => ui.showDestroy(game(), f, () => {
        if (!game().destroy(f)) return play('error');
        play('destroy'); stop(); changed();
      }),
      onMove: !canMove(f.type) ? undefined : () => take({ kind: 'move', type: f.type, level: f.level, figure: f }),
      onBetter: type => { if (!busy()) startPlacing(type, { x: f.x, y: f.y }); },
    }); }); // both ask much the same of the rules
  }
  /** Selects a figure and brings it into view. */
  function visit(f, from) { select(f, from); if (!inView(f)) flyTo(f.x - HALF, f.y - HALF); }
  /** One level up, without a question. Only a building that has to choose its way asks (where the difficulty lets it choose), and for one that is too dear the player saves up, or stops doing so. What else stands in the way is written in its menu. */
  function upgrade(f) {
    if (looking) return;
    const info = game().upgradeInfo(f), raise = path => {
      const gain = path ? game().choices(f).find(c => c.id === path) : info.gain;
      if (!game().upgrade(f, path)) return play('error');
      play('upgrade'); changed();
      ui.tellUpgrade(f, gain);
    };
    if (!info.ok) { if (info.poor) ui.toggleSaving(f); else play('error'); } else if (f.level === 3 && TYPES[f.type].paths && game().choosing) ui.showChoice(game(), f, raise); else raise();
  }

  // ---- A plan: something new, or a new place for a figure
  /** Takes something in hand. Nothing shows on the map until the player points at a tile. */
  function take(next, tile) {
    stop();
    if (looking) return;
    mode = { ...next, tiles: [], note: '', best: null };
    const { type } = mode, moving = mode.kind === 'move';
    ui.showPlacing(moving ? kindOf(mode.figure) : type, { mode: moving ? 'move' : 'build', rows: inRows(), onConfirm: () => confirm(), onClear: clear, onDone: stop, onSpots: JOINS.includes(type) || moving && (TYPES[type].unique || TYPES[type].single) ? undefined : showSpots, onTurn: moving || !canTurn(type) ? undefined : turn });
    if (tile) tile = fit(tile);
    if (tile && (shows(tile) || !why(tile))) { mode.tiles = [{ x: tile.x, y: tile.y, ...(tile.turned && { turned: true }) }]; if (!inView(tile)) flyTo(tile.x - HALF, tile.y - HALF); }
    play('select'); draw();
  }
  const startPlacing = (type, tile) => take({ kind: 'place', type, level: 1 }, tile);
  /** Many trees, one level each. The first one is chosen already. */
  function startRaising(f) {
    stop();
    mode = { kind: 'raise', type: f.type, tiles: [{ x: f.x, y: f.y }], note: '', done: null };
    ui.showPlacing(f.type, { mode: 'raise', rows: true, words: raiseWords, onConfirm: () => confirm(), onTop: () => confirm(true), onClear: clear, onDone: stop, onBack: () => { if (!busy()) undo(); } });
    play('select'); draw();
  }
  /** Water beside the land of the player that is to become land, see filling.js. */
  /** first: a tile that was pointed at, { x, y }. Then it is over with the order, or once no tile is left. ordered: only tells that a tile is on its way. */
  function startFilling(first = null, ordered = false) {
    stop();
    if (looking || busy() || !game().canMakeGround) return;
    mode = { kind: 'fill', type: 'Road', tiles: first ? [first] : [], note: '', quick: Boolean(first) || ordered, ordered };
    ui.showPlacing('Landing', { mode: 'fill', rows: true, words: landWords, onConfirm: () => confirm(), onClear: () => mode.quick ? stop() : clear(), onDone: stop });
    play('select'); draw();
  }
  /** What would stand on a tile of the plan: a better road is laid as a Road, so that it joins its neighbours. */
  const planned = t => ({ ...(mode.figure ?? laid(mode.type, mode.level)), x: t.x, y: t.y, ...(t.turned && { turned: true }) });
  /** Where a large building goes when the player points at a tile: on a good spot that is shown there, else where there is room, see placeNear(). Without any room on that island its middle goes to the tile, to show why not. Of anything else the tile itself. */
  function fit(t, turned = Boolean(mode.turned), strict = false) {
    if (!TYPES[mode.type].size) return t;
    const [w, h] = spanOf({ type: mode.type, turned }), off = s => { const m = middleOf(planned(s)); return Math.hypot(m.x - t.x, m.y - t.y); };
    const good = mode.best?.filter(s => tilesOf(planned(s)).some(([x, y]) => x === t.x && y === t.y)).sort((a, b) => off(a) - off(b))[0];
    if (good) return { x: good.x, y: good.y, ...(good.turned && { turned: true }) };
    return game().placeNear(mode.type, t, turned, strict) ?? { x: t.x - Math.floor((w - 1) / 2), y: t.y - Math.floor((h - 1) / 2), ...(turned && { turned }) };
  }
  const large = () => mode.kind === 'place' && Boolean(TYPES[mode.type].size);
  /** Whether a plan is shown here though it may not fit: a large building wherever it touches land, so that the player sees how big it is. */
  const shows = t => large() && tilesOf(planned(t)).some(([x, y]) => landAt(x, y));
  /** Turns the large building in hand by a quarter, about its middle. false: there is nothing to turn. */
  function turn() {
    if (mode?.kind !== 'place' || !canTurn(mode.type)) return false;
    const [t] = mode.tiles, middle = t && tilesOf(planned(t))[Math.floor(TYPES[mode.type].size[0] * TYPES[mode.type].size[1] / 2)];
    mode.turned = !(t ? t.turned : mode.turned); mode.best = null; ground.spots();
    if (middle) { const to = fit({ x: middle[0], y: middle[1] }, mode.turned, true); mode.note = ''; mode.tiles = [to]; if (!inView(to)) flyTo(to.x - HALF, to.y - HALF); }
    play('select'); draw();
    return true;
  }
  /** Why this tile cannot be part of the plan; '' when it can. Being short of money is no reason to forbid planning. */
  function why(t, tiles = mode.tiles) {
    if (filling()) return game().whyNoGround(t.x, t.y, tiles);
    if (raising()) { const f = game().figureAt(t.x, t.y); return f && isTree(f) ? '' : 'There is no tree of yours here.'; }
    if (mode.kind === 'move') { const { reason, poor } = game().moveOffer(mode.figure, t.x, t.y); return poor ? '' : reason; }
    return pretend(inRows() ? [...game().figures, ...tiles.map(planned)] : game().figures, () => game().obstacle(mode.type, t.x, t.y, t.turned));
  }
  /** What the plan costs, how much of it can be built, and why not all of it: { cost, count, reason, tiles: [{ x, y, ok }], swap }. swap: what trades places with the figure that moves. */
  function offer(tiles) {
    if (mode.kind === 'place') return game().planMany(mode.type, tiles);
    const [t] = tiles, { cost, reason, swap } = t ? game().moveOffer(mode.figure, t.x, t.y) : { reason: '' };
    return { cost, swap, count: t && !reason ? 1 : 0, reason, tiles: t ? [{ ...t, ok: !reason }] : [] };
  }
  /** Shows the plan as it is now. */
  function draw() {
    if (raising()) return drawRaise();
    if (filling()) return drawFill();
    const { figure } = mode, tiles = stroke ? drawn() : mode.tiles, plan = offer(tiles), { swap } = plan, news = tiles.map(planned), all = news.flatMap(f => tilesOf(f).map(([x, y]) => ({ x, y }))), at = new Set(all.map(keyOf));
    if (swap) news.push({ ...swap, x: figure.x, y: figure.y });
    const block = large() && tiles.length ? game().inTheWay(news[0]).map(String) : [], blocked = block.length > 0;
    const over = Boolean(TYPES[mode.type].onTop), others = game().figures.filter(o => o !== figure && !(at.has(keyOf(o)) && Boolean(TYPES[o.type].onTop) === over));
    pretend([...others, ...news], () => showPlans(news, blocked)); // they look as they will when built: roads joined to each other
    veil(swap ? [figure, swap] : over ? [] : all.map(t => game().figureAt(t.x, t.y)).filter(f => f && f !== figure && (!blocked || f.grown))); showLand(true, all);
    const wets = WATER.includes(mode.type) || swap && WATER.includes(swap.type), dry = wets ? pretend([...others, ...news], () => game().thirsty) : [];
    ground.tiles([...dry.map(({ x, y }) => ({ x, y, look: 'dry' })), ...plan.tiles.flatMap(t => tilesOf(planned(t)).map(([x, y]) => ({ x, y, look: t.ok || blocked && !block.includes(`${x},${y}`) ? 'plan' : 'bad' }))), ...(figure ? [{ x: figure.x, y: figure.y, look: swap ? plan.tiles[0].ok ? 'plan' : 'bad' : 'gold' }] : [])]);
    if (tiles.length === 1 && !stroke && !blocked) {
      const coverage = pretend(swap ? [...others, news[1]] : game().figures.filter(o => o !== figure), () => game().coverage({ ...news[0], type: mode.type, level: mode.level }));
      ground.ways(pretend([...others, ...news], () => waysOf(news[0], coverage))); influence.show(coverage, { ...tiles[0], span: spanOf(news[0]), ok: true });
    } else { ground.ways(); influence.hide(); }
    ui.setPlacing({ planned: tiles.length, count: plan.count, cost: large() && !plan.count ? plan.tiles[0]?.price : plan.cost, reason: plan.reason, note: mode.note, drawing: Boolean(stroke), spots: Boolean(mode.best), dry: wets ? dry.length : null, swap, place: TYPES[mode.type].mega && tiles.length ? placeWords(game(), news[0]) : '' });
  }
  function drawFill() {
    const tiles = stroke ? drawn() : mode.tiles, plan = game().planGround(tiles);
    ground.tiles(plan.tiles.map(({ x, y, ok, special }) => ({ x, y, look: ok ? special ? 'special' : 'plan' : 'bad' }))); showLand(true, [], true);
    ui.setPlacing({ planned: tiles.length, count: plan.count, cost: plan.cost, special: [...new Set(plan.tiles.filter(t => t.ok && t.special).map(t => t.land))], reason: plan.reason, next: game().tilePrice, note: mode.note, quick: mode.quick, ordered: mode.ordered && !tiles.length, drawing: Boolean(stroke) });
  }
  /** The chosen trees shine, in red those that cannot go up. */
  function drawRaise() {
    const { note, done } = mode, tiles = stroke ? drawn() : mode.tiles, chosen = tiles.map(t => game().figureAt(t.x, t.y)), plan = game().planRaise(chosen), top = stroke ? null : game().planTop(chosen);
    const marks = plan.trees.map(({ figure: { x, y }, ok }) => ({ x, y, look: ok ? 'plan' : 'bad' }));
    ground.tiles(marks);
    figures3D.highlight(new Map(marks.map(({ x, y, look }) => [figures3D.spot(x - HALF, y - HALF), COLOURS[look]])));
    ui.setPlacing({ ...plan, planned: tiles.length, money: game().money, note, done, drawing: Boolean(stroke), top: top?.cost > plan.cost ? top.cost : 0 });
  }
  /** Adds a tile to the plan, or moves the plan there. */
  function point(t) {
    mode.done = null;
    if (!raising() && !filling()) t = fit(t);
    const at = inRows() ? mode.tiles.findIndex(o => same(o, t)) : -1;
    const no = at < 0 ? why(t) : '';
    mode.note = shows(t) ? '' : no; // a plan that is shown says itself why it does not fit
    if (mode.note) { play('error'); ground.pulse([t]); return draw(); }
    if (at >= 0) mode.tiles.splice(at, 1); else if (inRows()) mode.tiles.push(t); else mode.tiles = [t];
    if (large()) { ground.pulse([planned(t)]); if (!inView(t)) flyTo(t.x - HALF, t.y - HALF); } // it may go beside the tile, or stay where it is
    play(no ? 'error' : 'plan'); draw();
  }
  function clear() { mode.tiles = []; mode.done = null; mode.note = ''; play('cancel'); draw(); }
  /** top: chosen trees go up as far as they can, not only one level. sure: the player has read what a mega structure takes. */
  function confirm(top = false, sure = false) {
    if (stroke || !mode.tiles.length) return;
    const { kind, type, figure, tiles } = mode;
    if (raising()) {
      const chosen = tiles.map(t => game().figureAt(t.x, t.y)), { raised, left } = top ? game().raiseTop(chosen) : game().raiseMany(chosen);
      if (!raised.length) return play('error');
      Object.assign(mode, { note: '', done: { count: raised.length, left, top } }); // they stay chosen: often the next level comes right after
      play('upgrade'); return changed();
    }
    if (filling()) {
      if (!game().makeGround(tiles).count) { draw(); return play('error'); }
      play('build'); if (mode.quick) stop(); else { mode.tiles = []; mode.note = ''; } changed(); return;
    }
    if (TYPES[type].mega && !sure) return offer(tiles).count ? ui.askStage(game(), planned(tiles[0]), () => confirm(false, true)) : play('error');
    if (!(kind === 'move' ? game().move(figure, tiles[0].x, tiles[0].y) : game().placeMany(type, tiles).placed.length)) { draw(); return play('error'); }
    stop(); play('build'); changed();
    if (kind === 'place' && !TYPES[type].unique && !TYPES[type].single && !TYPES[type].keepsake && !TYPES[type].mega) ui.showAgain(type, () => { if (!busy()) startPlacing(type); });
  }
  /** Marks the three best places, or takes the marks away again. */
  function showSpots() {
    if (mode.best) mode.best = null; else {
      findBest();
      if (!mode.best.length) { mode.best = null; mode.note = 'There is no free place for it.'; }
      else if (!mode.best.some(inView)) flyTo(mode.best[0].x - HALF, mode.best[0].y - HALF);
    }
    play('select'); markBest(); draw();
  }
  const markBest = () => ground.spots((mode.best ?? []).flatMap(s => tilesOf(planned(s)).map(([x, y]) => ({ x, y }))));
  function findBest() {
    const cx = controls.target.x + HALF, cy = controls.target.z + HALF, far = s => Math.hypot(s.x - cx, s.y - cy), best = [];
    for (const s of game().goodSpots(mode.type).sort((a, b) => b.score - a.score || far(a) - far(b))) if (best.length < 3 && (mode.kind === 'place' || !why(s))) best.push(s);
    mode.best = best;
  }
  function openBuild(tile) {
    stop();
    if (tile) ground.tiles([{ ...tile, look: 'good' }]);
    play('select');
    ui.openBuild(game(), { onPick: type => startPlacing(type, tile), onClose: () => ground.tiles(), land: tile && landAt(tile.x, tile.y) });
  }

  // ---- Drawing a row
  /** The map holds still during a stroke. Its controls go on following the fingers, so that a pinch can take over at once. */
  const hold = on => { controls.enablePan = controls.enableRotate = controls.enableZoom = !on; };
  function startStroke(id, tile) {
    stroke = { id, to: tile, walk: [tile], moved: false, dirty: true };
    mode.note = '';
    hold(true);
    // What the trembling finger set in motion stops here.
    const { enableDamping } = controls; controls.enableDamping = false; controls.update(); controls.enableDamping = enableDamping;
    ground.pulse([tile]);
    navigator.vibrate?.(12);
  }
  function drawTo(to) {
    if (!to || same(to, stroke.to)) return;
    stroke.to = to; stroke.moved = stroke.dirty = true;
    walkTo(stroke.walk, to);
  }
  /** The plan with the new row: every tile of it where something can stand. */
  function drawn() {
    const all = [...mode.tiles];
    for (const t of stroke.walk) if (!all.some(o => same(o, t)) && !why(t, all)) all.push({ x: t.x, y: t.y });
    return all;
  }
  function giveUp() { stroke = null; draw(); }
  function finishStroke() {
    const { moved, walk } = stroke, all = drawn();
    stroke = null;
    if (!moved) return point(walk[0]);
    mode.tiles = all; mode.done = null; play('plan'); draw();
  }

  // ---- Fingers, mouse and keys
  const fingers = new Set();
  let press = null; // { id, x, y, t, timer }: it may still become a tap or a long press
  const letGo = () => { clearTimeout(press?.timer); press = null; };
  /** The tile that a tap or a long press means: of a tree the crown counts too. */
  function aim(x, y) { const f = raising() && pick(x, y).figure; return f && isTree(f) && own(f) ? { x: f.x, y: f.y } : tileAt(x, y); }
  function longPress(e) {
    const tile = aim(e.clientX, e.clientY);
    if (onMap() || !inRows() || !tile || !landAt(tile.x, tile.y) && !filling()) return;
    letGo();
    startStroke(e.pointerId, tile);
  }
  function tap(x, y) {
    if (onMap()) return toLand(x, y);
    if (holding()) { const tile = aim(x, y); if (mode.quick && !mode.tiles.length && !(tile && !why(tile))) return stop(); if (tile) point(tile); if (mode.quick && !mode.tiles.length) stop(); return; }
    if (onPop(x, y)) return;
    const { figure, tile, island } = pick(x, y);
    const free = !figure && tile && !looking && game().canPlace(tile.x, tile.y);
    if ((figure ? figure.type === 'Road' : !free && !mode) && onPerson(x, y)) return; // beside an open menu a tap only closes it
    const { rivals } = game(), rival = rivals.kingdoms.find(k => figure ? k.figures.includes(figure) : island && k.lands.includes(island.name));
    if (rival) { stop(); ui.closeBuild(); play('select'); return ui.showRivals(game(), rival.id); }
    if (figure && figure !== mode?.figure) { ui.closeBuild(); return ui.sheet() ? visit(figure) : select(figure); } // a sheet could lie over the building
    if (mode) return stop();
    if (free) return openBuild(tile);
    ui.closeBuild();
    if (island?.old) { play('select'); return ui.showOld(game()); }
    const castle = island?.kind === 'storm' && (!tile || landAt(tile.x, tile.y) !== island || game().shut(tile.x, tile.y)); // or a part that is not won yet
    if (island && !looking && (castle || !game().isSettled(island))) { play('select'); return ui.showSea(game(), castle || island.kind === 'storm' ? 'storm' : 'land'); }
    // Water beside the land of the player: one more tile there, without the way through the menu.
    const spot = !figure && !tile && tileAt(x, y);
    if (!spot || looking || busy() || !game().canMakeGround) return;
    if (game().works.some(w => same(w, spot))) startFilling(null, true); else if (!game().whyNoGround(spot.x, spot.y)) startFilling(spot);
  }
  // On the window and before the map's own controls, which must find themselves switched on or off already.
  const early = { capture: true };
  addEventListener('pointerdown', e => {
    if (e.target !== canvas) return;
    fingers.add(e.pointerId);
    letGo();
    if (fingers.size > 1) { if (stroke) giveUp(); return hold(false); }
    if (e.button !== 0 || busy() || ui.isModal() || covered(e.clientX, e.clientY)) return; // the map can be moved through a panel, but not built on
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
    if (inRows()) { if (e.shiftKey) longPress(e); else press.timer = setTimeout(longPress, HOLD, e); }
  }, early);
  addEventListener('pointermove', e => {
    if (stroke?.id === e.pointerId) return drawTo(tileAt(e.clientX, e.clientY, raising() ? CROWN : 0));
    if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLACK) letGo();
  }, early);
  addEventListener('pointerup', e => {
    fingers.delete(e.pointerId);
    const p = press;
    if (!fingers.size) hold(false);
    if (p?.id === e.pointerId) { letGo(); if (!busy() && !ui.isModal() && e.timeStamp - p.t <= SLOW) tap(e.clientX, e.clientY); }
    if (stroke?.id === e.pointerId) finishStroke();
  }, early);
  addEventListener('pointercancel', e => { fingers.delete(e.pointerId); letGo(); if (stroke) giveUp(); if (!fingers.size) hold(false); }, early);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  // A touch also sends a click a moment later, which would press whatever has just opened under the finger.
  canvas.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  Object.assign(canvas.style, { userSelect: 'none', webkitUserSelect: 'none', webkitTouchCallout: 'none' });

  const ARROWS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }, STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  addEventListener('keydown', e => {
    const mine = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (stroke && e.key === 'Escape') { mine(); return giveUp(); }
    if (busy() || ui.isModal() || e.target.closest?.('input, textarea, select')) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') { mine(); return undo(); }
    if (!holding() || stroke || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter' && e.target === document.body && !e.repeat) { mine(); confirm(); }
    if (e.key in ARROWS) {
      // The arrows move the plan as the player sees the map, however it is turned; with Shift they add to a row.
      const [dx, dy] = STEPS[(ARROWS[e.key] + 4 - Math.round(controls.getAzimuthalAngle() / (Math.PI / 2))) % 4], last = mode.tiles.at(-1);
      mine();
      if (filling()) {
        const cx = controls.target.x + HALF, cy = controls.target.z + HALF, rest = e.shiftKey ? mode.tiles : mode.tiles.slice(0, -1), free = t => !why(t, rest);
        let t = null;
        if (last) for (let k = 1; k < 40 && !t; k++) { const o = { x: last.x + dx * k, y: last.y + dy * k }; if (!rest.some(r => same(r, o)) && free(o)) t = o; }
        else for (let r = 0; r < 24 && !t; r++) for (let j = -r; j <= r && !t; j++) for (let i = -r; i <= r && !t; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r) { const o = { x: Math.round(cx) + i, y: Math.round(cy) + j }; if (free(o)) t = o; }
        if (!t) return;
        mode.tiles = [...rest, t]; mode.note = ''; draw(); if (!inView(t)) flyTo(t.x - HALF, t.y - HALF); return;
      }
      const middle = () => { const cx = controls.target.x + HALF, cy = controls.target.z + HALF; return (raising() ? trees() : game().places(mode.type).map(([x, y, turned]) => ({ x, y, ...(turned && { turned }) }))).filter(s => !why(s)).sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0]; };
      // Over what stands in the way, to the next tile where it fits. A large building goes tile by tile.
      const step = o => ({ x: o.x + dx, y: o.y + dy, ...(last.turned && { turned: true }) });
      const centre = () => { const t = fit({ x: Math.round(controls.target.x + HALF), y: Math.round(controls.target.z + HALF) }); return shows(t) ? t : undefined; }; // it fits nowhere
      let t = last ? step(last) : middle() ?? centre();
      const rest = last && !(e.shiftKey && inRows()) ? mode.tiles.slice(0, -1) : mode.tiles;
      while (last && t && !shows(t) && landAt(t.x, t.y) && (rest.some(o => same(o, t)) || why(t, rest))) t = step(t);
      if (!t || !shows(t) && !landAt(t.x, t.y)) return;
      mode.tiles = [...rest, { x: t.x, y: t.y, ...(t.turned && { turned: true }) }]; mode.note = ''; draw();
      if (!inView(t)) flyTo(t.x - HALF, t.y - HALF);
    }
  }, early);

  /** After every change to the kingdom. */
  function refresh() {
    if (mode?.kind === 'figure') own(mode.figure) ? showInfluence(mode.figure) : stop();
    if (!holding()) return;
    if (filling()) { if (!game().canMakeGround) return stop(); mode.tiles = mode.tiles.filter(t => !landAt(t.x, t.y)); return draw(); }
    if (!(raising() ? trees().length : mode.kind === 'move' ? own(mode.figure) : game().unlocked(mode.type))) return stop();
    const { tiles } = mode; mode.tiles = [];
    for (const t of tiles) if (shows(t) || !why(t)) mode.tiles.push(t);
    if (mode.best) { findBest(); markBest(); }
    draw();
  }
  /** Before every picture. Whatever takes long is done here, at most once a picture. */
  function frame(dt) {
    ground.update(dt);
    if (stroke?.dirty) { stroke.dirty = false; draw(); }
  }
  return {
    stop, select, visit, upgrade, turn, startPlacing, startFilling, openBuild, undo, refresh, frame,
    /** Nothing is selected, planned or chosen. */
    get idle() { return !mode; },
    /** Whether something is being planned on the ground. */
    get holding() { return Boolean(holding()); },
    get selected() { return mode?.kind === 'figure' ? mode.figure : null; },
    /** What is planned last: the buttons of the plan stand beside it. */
    get planned() { const t = holding() && !stroke && mode.tiles.at(-1); return t ? { x: t.x, y: t.y, type: mode.type, turned: t.turned } : null; },
  };
}
