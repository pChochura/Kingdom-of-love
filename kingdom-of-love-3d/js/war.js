// The director of a battle of Warlord: the player places the groups, gives them orders while they fight, and sees it on the map. battle.js decides everything; here it is only shown and asked.
import * as THREE from 'three';
import { HOUSE, STEP, TOWER, Battle, FIT, DOWN, ABOARD, GONE, LANDING } from './battle.js';
import { fieldOf, plainField } from './battlefield.js';
import { MINE } from './battle-scene.js';
import { createFighters } from './fighters.js';
import { LANDS, SIZE, landAt } from './kingdom.js';
import { ARMY, BEACH, FOES, GATE_AT } from './trial.js';
import { nameOf } from './dom.js';
import { tr } from './lang.js';

const HALF = (SIZE - 1) / 2, PAVING = 0.036, SLACK = 8, FAST = 2, FAR_OUT = 6; // FAR_OUT: tiles from the beach to where the ships wait
const MOTION = { idle: 'wary', go: null, flee: null, fight: 'duel', shoot: 'shoot', break: 'chop', plunder: 'bend', hurt: 'hurt' }, TOOL = { spear: 'spear', rider: 'spear', archer: 'bow', ram: 'none' };
const smooth = k => k * k * (3 - 2 * k), clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/** ground(x, y): the place on the map under a point of the screen. screen(x, y, z): the other way round. figures(): what stands on the land. fell(figure): a piece of wall is broken. leave(): back home. */
export function createWar({ scene, world, people, camera, controls, canvas, ui, play: sound, figures, ground, screen, fell, leave }) {
  const fighters = createFighters(scene), ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6e2', transparent: true, opacity: 0.9, depthTest: false })), goal = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.26, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2b632', transparent: true, opacity: 0.95, depthTest: false }));
  for (const o of [ring, goal]) { o.visible = false; o.renderOrder = 9; scene.add(o); }
  let now = null; // { foe, field, places, battle, phase: 'place' | 'fight' | 'over', chosen, paused, pace, lag, clock, … }
  let worker = null, asked = 0;
  const land = LANDS[0];

  const setupOf = (field, foe, places) => ({ field, raid: foe.raid, groups: [...ARMY.map((g, i) => ({ side: 0, kind: g.kind, n: g.n, ...places[i] })), ...foe.groups.map(([kind, n, ship]) => ({ side: 1, kind, n, ship }))] });
  const pick = () => ui.askFoe(FOES, foe => begin(foe), leave);

  function begin(foe) {
    const there = figures(), shore = { ...world.shoreOf(land.name, there), x: BEACH.x - HALF, z: BEACH.y - HALF, dx: BEACH.dx, dz: BEACH.dz };
    const field = fieldOf(land, there, shore, f => f.x === GATE_AT.x && f.y === GATE_AT.y), places = ARMY.map(g => field.toField({ x: g.x - HALF, z: g.y - HALF }));
    const roads = new Set(there.filter(f => f.type === 'Road').map(f => f.x + ',' + f.y)), height = (x, z) => { const i = Math.round(x + HALF), j = Math.round(z + HALF); return landAt(i, j) === land ? roads.has(i + ',' + j) ? PAVING : 0 : shore.height(x, z); };
    const ships = field.berths.map((b, i) => { const p = field.toWorld(b), end = { x: p.x + BEACH.dx * 0.55, z: p.z + BEACH.dz * 0.55 }; return { end, start: { x: end.x + (i - 1) * 0.5, z: end.z + FAR_OUT }, x: 0, z: 0, yaw: Math.PI, color: new THREE.Color(foe.color), size: 0.95 }; });
    now = { foe, field, places, height, ships, seed: Math.floor(Math.random() * 1e9), phase: 'place', chosen: null, paused: false, pace: 1, lag: 0, clock: 0, odds: null, first: null };
    people.clear(land); world.setLanding({ army: '', ships, clear: () => true });
    controls.enabled = true; look();
    set();
    now.box = ui.showWar({ foe, groups: ARMY, battle: now.battle, onChoose: choose, onOrder: order, onSpot: name => told(spotOf(name)), onStart: start, onPause: pause, onPace: on => { now.pace = on ? FAST : 1; }, onSkip: skip, onLeave: stop });
    ask(); refresh(); sound('horn');
  }
  /** The whole south of the town and the ships. */
  function look() { const tall = Math.max(1, 1.35 / camera.aspect) ** 0.62; controls.target.set(0, 0, 4.7); camera.position.set(0, 16.5 * tall, 4.7 + 8.6 * tall); }
  /** The battle anew, with everybody where they are placed. */
  function set() {
    now.battle = new Battle({ ...setupOf(now.field, now.foe, now.places), seed: now.seed }); now.battle.arrows = [];
    const { battle, field, foe } = now, start = field.toWorld(field.square), actors = battle.men.map(m => ({ m, side: m.side ? 'attack' : 'defend', color: m.side ? foe.color : MINE, nr: m.nr, kind: m.kind === 'spear' ? undefined : m.kind, beat: m.nr * 0.37 % 2.2, post: null }));
    for (const m of battle.men) if (m.kind === 'ram') for (const s of [1, -1]) actors.push({ m, beside: s, side: 'attack', color: foe.color, nr: 500 + actors.length, beat: s, post: null });
    for (const m of battle.men) { m.px = m.x; m.pz = m.z; }
    now.arrows = []; now.hits = []; now.shown = { arrows: 0, hits: 0, fallen: 0 }; now.flag = { x: start.x + 0.3, z: start.z + 0.3, from: MINE, to: null, t: 0 };
    fighters.begin({ actors, arrows: now.arrows, hits: now.hits, flag: now.flag, where }, now.height);
  }
  function where(one) {
    const { m } = one, k = now.lag / STEP;
    if (m.state === ABOARD || m.state === GONE) return { x: 0, z: 0, s: 0, speed: 0, motion: null, face: null, hold: 'none', yaw: null };
    const p = now.field.toWorld({ x: m.px + (m.x - m.px) * k, z: m.pz + (m.z - m.pz) * k }), yaw = Math.atan2(m.fx, m.fz);
    const { men } = m.group, aside = (one.beside ?? 0) * 0.15 + (m.kind === 'ram' ? (men.indexOf(m) - (men.length - 1) / 2) * 0.42 : 0); // rams go side by side: the rules let them share a place
    p.x += Math.cos(yaw) * aside; p.z -= Math.sin(yaw) * aside;
    const still = now.phase !== 'fight' || now.paused, speed = still ? 0 : Math.sqrt((m.x - m.px) ** 2 + (m.z - m.pz) ** 2) / STEP, going = speed > 0.12;
    const motion = m.state === DOWN ? 'hurt' : now.phase === 'over' && !m.group.broken && m.side === (now.battle.won ? 1 : 0) ? 'cheer' : going ? null : one.beside ? 'support' : MOTION[m.act] ?? 'wary';
    return { ...p, s: 1, speed: going ? speed : 0, motion, face: null, hold: one.beside || m.state === DOWN ? 'none' : m.group.loot ? m.nr % 2 ? 'sack' : 'crate' : TOOL[m.kind], yaw };
  }

  // ---- what the player does
  const mine = nr => now.battle.groups[nr];
  function choose(nr) {
    if (!now || now.phase === 'over') return;
    if (nr !== null && (mine(nr).broken || !mine(nr).left)) return;
    now.chosen = now.chosen === nr ? null : nr; sound('select'); refresh();
  }
  /** 'beach', 'gate', 'tower' or 'square', as a place on the field. */
  function spotOf(name) {
    const { field } = now, gate = field.toField({ x: GATE_AT.x - HALF, z: GATE_AT.y - HALF });
    if (name === 'beach') return { x: gate.x, z: field.berths[0].z - 2.2 };
    if (name === 'gate') return { x: gate.x, z: gate.z - 1 };
    if (name === 'tower') { const g = mine(now.chosen ?? 0).middle, t = field.towers.reduce((a, b) => Math.abs(b.x - g.x) < Math.abs(a.x - g.x) ? b : a); return { x: t.x, z: t.z - 1 }; }
    return field.square;
  }
  /** A place for the chosen group: where it stands at first, or where it goes and holds. */
  function told(p) {
    if (now.chosen === null) return;
    if (now.phase === 'place') {
      if (!now.battle.open(p.x, p.z)) return sound('error');
      now.places[now.chosen] = p; now.chosen = null; set(); now.box.fresh(now.battle); ask(); sound('select'); return refresh();
    }
    give({ kind: 'hold', x: p.x, z: p.z });
  }
  const order = kind => { if (now.chosen !== null && now.phase === 'fight') give({ kind }); };
  /** Once an order is given, time goes on. */
  function give(o) { now.battle.order(now.chosen, o); now.said = { nr: now.chosen, ...o }; now.chosen = null; sound('select'); refresh(); }
  function tap(x, y) {
    const p = ground(x, y); if (!p || now.chosen === null) return;
    const at = now.field.toField(p), c = now.battle.cell(at.x, at.z), t = c < 0 ? 0 : now.battle.tiles[c];
    const foe = now.phase === 'fight' && now.battle.men.filter(m => m.side && m.state === FIT).map(m => ({ m, d: (m.x - at.x) ** 2 + (m.z - at.z) ** 2 })).sort((a, b) => a.d - b.d)[0];
    if (foe && foe.d < 0.3) return give({ kind: 'charge', foe: foe.m.group.nr });
    if (now.phase === 'fight' && (t === HOUSE || t === TOWER)) { const house = now.field.houses.findIndex(h => h.tiles.includes(c)); return give({ kind: 'protect', ...(house >= 0 ? { house } : { x: at.x, z: at.z }) }); }
    told(at);
  }
  function charge(nr) { if (now.phase === 'fight' && now.chosen !== null) give({ kind: 'charge', foe: nr }); }
  const pause = () => { if (now.phase !== 'fight') return; now.paused = !now.paused; sound('select'); refresh(); };
  function start() { if (now.phase !== 'place') return; now.phase = 'fight'; now.chosen = null; now.first = now.odds; asked++; sound('alarm'); refresh(); }
  /** To the end, as the captain would do from here on. */
  function skip() { if (now.phase === 'place') start(); now.battle.finish(); catchUp(); finish(); }
  function stop() { const { box } = now; box.close(); clear(); pick(); }
  function clear() { asked++; for (const f of now.broken ?? []) fell(f, true); now = null; ring.visible = goal.visible = false; fighters.end(); world.setLanding(null); people.clear(null); }

  // ---- how likely it is to win without orders
  function ask() {
    now.odds = null; const id = ++asked;
    if (!worker) { worker = new Worker(new URL('./battle-worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { if (data.id === asked && now?.phase === 'place') { now.odds = data.odds; refresh(); } }; }
    worker.postMessage({ id, setup: setupOf(plainField(now.field), now.foe, now.places) });
  }

  // ---- every picture
  /** What happened in the battle since the last look: arrows, dust, broken walls, sounds. */
  function catchUp() {
    const { battle, field, shown } = now, time = battle.time;
    for (; shown.arrows < battle.arrows.length; shown.arrows++) { const a = battle.arrows[shown.arrows], p = field.toWorld({ x: a.x0, z: a.z0 }), q = field.toWorld({ x: a.x1, z: a.z1 }); now.arrows.push({ t: a.step * STEP, long: 0.55, x0: p.x, y0: a.tower ? 0.7 : 0.17, z0: p.z, x1: q.x, z1: q.z }); }
    while (now.arrows[0] && now.arrows[0].t < time - 3) now.arrows.shift();
    const dust = (x, z) => { now.hits.push({ t: time, x, z }); sound('destroy'); };
    for (; shown.hits < battle.hits.length; shown.hits++) { const p = field.toWorld(battle.hits[shown.hits].house); dust(p.x, p.z); }
    for (; shown.fallen < battle.fallen.length; shown.fallen++) { const c = battle.fallen[shown.fallen].cell, p = field.toWorld({ x: c % field.w, z: Math.floor(c / field.w) }); dust(p.x, p.z); (now.broken ??= []).push(field.owner[c]); fell(field.owner[c]); }
    if (battle.men.some(m => m.act === 'fight' && m.state === FIT) && time > (now.clash ?? 0)) { now.clash = time + 1.1; sound('clash'); }
  }
  function frame(dt) {
    if (!now) return;
    const { battle } = now; now.clock += dt;
    if (now.phase === 'fight' && !now.paused && now.chosen === null) {
      now.lag += dt * now.pace;
      while (now.lag >= STEP && !battle.over) { now.lag -= STEP; for (const m of battle.men) { m.px = m.x; m.pz = m.z; } battle.tick(); if (battle.step * STEP === LANDING) sound('horn'); for (const m of battle.men) if (m.px === 0 && m.pz === 0) { m.px = m.x; m.pz = m.z; } catchUp(); }
      if (battle.over) finish();
    }
    // The ships come in once the battle begins, and leave with whoever got aboard.
    const k = now.phase === 'place' ? 0 : smooth(clamp(battle.time / LANDING, 0, 1)), away = now.phase === 'over' && !battle.men.some(m => m.side && m.state === FIT && !m.group.broken) ? smooth(clamp((now.clock - now.ended) / 5, 0, 1)) : 0;
    for (const s of now.ships) { const u = k * (1 - away); s.x = s.start.x + (s.end.x - s.start.x) * u; s.z = s.start.z + (s.end.z - s.start.z) * u; }
    fighters.update(battle.time + now.lag + (now.phase === 'over' ? now.clock - now.ended : 0), now.clock);
    const g = now.chosen === null ? null : mine(now.chosen), mark = now.phase === 'fight' && g?.order?.x !== undefined ? g.order : null;
    ring.visible = Boolean(g); if (g) { const p = now.field.toWorld(g.middle); ring.position.set(p.x, 0.06, p.z); ring.scale.setScalar(1.3 + Math.sin(now.clock * 5) * 0.08); }
    goal.visible = Boolean(mark); if (mark) { const p = now.field.toWorld(mark); goal.position.set(p.x, 0.06, p.z); }
    now.box.move(battle.groups.map(o => { const p = now.field.toWorld(o.middle), at = screen(p.x, 0.5, p.z); return { x: at.x, y: at.y, on: o.left > 0 && !(o.side && now.phase === 'place') && at.visible }; }));
    if (Math.floor(now.clock * 5) !== now.told) { now.told = Math.floor(now.clock * 5); refresh(); }
  }
  function refresh() { const { battle, phase, chosen, paused, odds, said } = now; now.box.show({ battle, phase, chosen, paused, odds, said, onFoe: charge }); }
  function finish() {
    if (now.phase === 'over') return;
    const { battle, foe, first } = now; Object.assign(now, { phase: 'over', chosen: null, ended: now.clock, lag: 0 }); for (const m of battle.men) { m.px = m.x; m.pz = m.z; }
    if (battle.won && !foe.raid) Object.assign(now.flag, { to: foe.color, t: battle.time + 0.5 });
    sound(battle.won ? 'lost' : 'cheer'); refresh();
    const again = () => { const { foe } = now; now.box.close(); clear(); begin(foe); }, names = battle.hits.map(h => tr(nameOf(h.house.figure?.type ?? 'House'))), houses = [...new Set(names)].map(n => { const many = names.filter(o => o === n).length; return many > 1 ? `${n} ×${many}` : n; });
    now.box.end({ battle, foe, odds: first, houses, again, other: stop, leave: () => { now.box.close(); clear(); leave(); } });
  }
  let press = null;
  canvas.addEventListener('pointerdown', e => { press = now && e.isPrimary ? { x: e.clientX, y: e.clientY } : null; });
  canvas.addEventListener('pointerup', e => { if (press && now && Math.hypot(e.clientX - press.x, e.clientY - press.y) < SLACK) tap(e.clientX, e.clientY); press = null; });
  addEventListener('keydown', e => {
    if (!now || now.phase === 'over' || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    const key = e.key.toLowerCase(), kind = { h: 'hold', c: 'charge', f: 'back', p: 'protect' }[key];
    if (key >= '1' && key <= '4') choose(Number(key) - 1); else if (kind) order(kind); else if (key === ' ' && !e.target.closest?.('button')) pause(); else if (key === 'escape' && now.chosen !== null) choose(null); else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  return { open: pick, frame, warm: () => fighters.warm(), rest: () => fighters.end(), get on() { return now !== null; } };
}
