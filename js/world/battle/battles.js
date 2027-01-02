// The director of a battle: puts the scene of battle-scene.js on the map, moves the camera, and clears everything away again.
// Whatever it shows is decided before, and the kingdom is saved before: skipped at any moment, the game is as if it had been watched to the end.
import * as THREE from 'three';
import { LANDS, SIZE, landAt } from '../../rules/kingdom.js';
import { createFighters } from './fighters.js';
import { stage } from './battle-scene.js';
import { tx } from '../../language/lang.js';

const HALF = (SIZE - 1) / 2, FAST = 2, HOMEWARD = 1.1; // how much faster it can go, seconds for the camera to go back
const PAVING = 0.036; // height of a road, as in people.js
const smooth = k => k * k * (3 - 2 * k);
const soldiers = n => n === 1 ? '1 soldier' : tx`${n} soldiers`;

/** The battles of a night, the one first that matters most: for Home, then for land, then the raids; what others do to the player before what the player does. */
export const byWeight = fought => { const weight = f => (f.land === 'Home' ? 8 : 0) + (!f.raid && f.won ? 4 : 0) + (f.own ? 0 : 2) + (f.won ? 1 : 0); return [...fought].sort((a, b) => weight(b) - weight(a)); };
/** What happens, for everybody who reads: [{ t, text }]. The last one is the news itself. */
export function captionsOf(facts, play) {
  const { own, land, rival, attackers, defenders } = facts, all = defenders + facts.helpers.reduce((n, h) => n + h.soldiers, 0);
  return [
    { t: 0.4, text: own ? tx`Your ships reach ${land}. Aboard: ${soldiers(attackers)}.` : tx`Ships from ${rival} reach ${land}. Aboard: ${soldiers(attackers)}.` },
    { t: play.land + 3.2, text: all ? own ? play.brave ? tx`Waiting for you: ${soldiers(all)}. Villagers help them.` : tx`Waiting for you: ${soldiers(all)}.` : play.allies ? tx`On your side: ${soldiers(all)}, allies among them.` : play.brave ? tx`On your side: ${soldiers(all)}. Villagers help them.` : tx`On your side: ${soldiers(all)}.` : play.brave ? 'There are no soldiers here. The villagers take up brooms and pitchforks.' : own ? 'Nobody is here to stop you.' : 'Nobody is here to stop them.' },
    { t: play.turn + 0.8, text: facts.text },
  ];
}

/** figures(land): all that stands there now. release(figure): a building shows its new level. flash: draws one picture seen from { x, z, far, yaw } and returns it. */
export function createBattles({ scene, world, people, camera, controls, ui, play: sound, figures, release, flash }) {
  const fighters = createFighters(scene), held = new Set(); // buildings that keep their old look until the scene gets to them
  let now = null; // { facts, play, t, pace, from, cues, done }
  let homeward = null; // { from, to, age }: the camera on its way back

  /** Where the camera is: { x, z, far, yaw, high }, high: how steep it looks down. */
  const look = () => { const { target } = controls, s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target)); return { x: target.x, z: target.z, far: s.radius, yaw: s.theta, high: s.phi }; };
  const aim = ({ x, z, far, yaw, high }) => { controls.target.set(x, 0, z); camera.position.setFromSphericalCoords(far, high, yaw).add(controls.target); };
  const between = (a, b, k) => Object.fromEntries(Object.keys(a).map(key => [key, a[key] + ((b[key] ?? a[key]) - a[key]) * k]));
  const CLOSEST = controls.minDistance, HIGH = 0.88, narrow = () => Math.max(1, 1.25 / camera.aspect) ** 0.7; // on an upright phone from further away

  /** Puts everybody in their places. To be called while it is dark. */
  function prepare(facts) {
    const land = LANDS.find(l => l.name === facts.land), there = figures(land), shore = world.shoreOf(facts.land, there), play = stage(facts, { land, figures: there, shore });
    const roads = new Set(there.filter(f => f.type === 'Road').map(f => f.x + ',' + f.y)), used = new Set(play.actors.flatMap(a => a.track.steps.map(s => Math.round(s.x1 * 2) + ',' + Math.round(s.z1 * 2))));
    const height = (x, z) => { const i = Math.round(x + HALF), j = Math.round(z + HALF); return landAt(i, j) === land ? roads.has(i + ',' + j) ? PAVING : 0 : shore.height(x, z); };
    const { yaw } = play.shots[0], toward = (x, z) => (x - play.field.x) * Math.sin(yaw) + (z - play.field.z) * Math.cos(yaw), aside = (x, z) => Math.abs((x - play.field.x) * Math.cos(yaw) - (z - play.field.z) * Math.sin(yaw));
    // No plants where they fight and walk, nor between them and the camera.
    const clear = (x, z) => { if (Math.hypot(x - play.field.x, z - play.field.z) < play.half + 1.2 || toward(x, z) > 0 && toward(x, z) < 5 && aside(x, z) < play.half + 1.2) return true; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (used.has(Math.round(x * 2) + i + ',' + (Math.round(z * 2) + j))) return true; return false; };
    const shots = play.shots.sort((a, b) => a.t - b.t).map(s => ({ high: HIGH, ...s, far: s.far && s.far * narrow() })), captions = captionsOf(facts, play);
    now = { facts, play, t: 0, pace: 1, shots, captions, cues: [...play.cues], ships: play.ships.map(s => ({ ...s, color: new THREE.Color(s.color), size: 0.95 })), from: look(), done: null, box: null };
    people.clear(land); world.setLanding({ army: 'armyarmy-' + facts.army, ships: now.ships, clear });
    fighters.begin(play, height); set(0);
  }
  /** Everything as it is at second t, but not the camera. */
  function set(t) {
    now.t = t; fighters.update(t);
    for (const s of now.ships) {
      let i = s.way.length - 1; while (i > 0 && s.way[i].t > t) i--;
      const a = s.way[i], b = s.way[i + 1] ?? a, k = b.t > a.t ? smooth(Math.min(1, (t - a.t) / (b.t - a.t))) : 1;
      s.x = a.x + (b.x - a.x) * k; s.z = a.z + (b.z - a.z) * k; s.yaw = a.yaw + (b.yaw - a.yaw - 2 * Math.PI * Math.round((b.yaw - a.yaw) / (2 * Math.PI))) * k;
    }
    for (const { t: when, figure } of now.play.hits) if (t >= when && held.delete(figure)) release(figure);
  }
  function viewAt(t) {
    let last = now.from, at = 0;
    for (const s of now.shots) { const to = s.hold ? last : { ...last, ...s }; if (t < s.t) return between(last, to, smooth((t - at) / (s.t - at))); last = to; at = s.t; }
    return last;
  }
  /** Shows what was prepared, up to the end or until somebody skips it. */
  const run = () => new Promise(done => {
    const { facts } = now;
    now.done = done; now.from = look(); controls.enabled = false; controls.minDistance = 3; homeward = null;
    now.box = ui.showBattle({ title: tx`Battle: ${facts.land}`, onSkip: skip, onPace: fast => { if (now) now.pace = fast ? FAST : 1; } });
  });
  function frame(dt) {
    if (homeward) {
      homeward.age += dt; const k = Math.min(1, homeward.age / HOMEWARD);
      aim(between(homeward.from, homeward.to, smooth(k)));
      if (k === 1) { homeward = null; controls.enabled = true; controls.minDistance = CLOSEST; }
    }
    if (!now?.done) return;
    const t = now.t + dt * now.pace;
    set(t); aim(viewAt(t));
    while (now.cues[0]?.t <= t) sound(now.cues.shift().sound);
    while (now.captions[0]?.t <= t) now.box.say(now.captions.shift().text);
    if (t >= now.play.end) skip();
  }
  /** The end, whenever it comes. */
  function skip() {
    if (!now?.done) return;
    const { done, box, from } = now;
    clear(); box.close();
    homeward = { from: look(), to: from, age: 0 };
    done();
  }
  function clear() { now = null; held.clear(); fighters.end(); world.setLanding(null); people.clear(null); }
  /** For whoever wants no moving pictures: one of the middle of the fight, or null. */
  function still(facts) {
    prepare(facts);
    try { const t = facts.won && !facts.raid ? now.play.end - 1 : now.play.meet + 1.2; for (let i = 5; i >= 0; i--) set(t - i * 0.1); return flash({ ...now.shots[0], far: now.shots[0].far / narrow() * 0.8 }); } finally { clear(); }
  }
  return {
    prepare, run, skip, still, frame, drop: clear, warm: () => fighters.warm(), rest: () => fighters.end(),
    /** Until the scene shows it, a building that was hit looks as before. */
    hold: list => { for (const f of list) held.add(f); }, holds: f => held.has(f),
  };
}
