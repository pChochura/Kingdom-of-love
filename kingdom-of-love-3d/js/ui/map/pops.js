// Small notes over the town: signs over buildings, see Game.signs, and what people say, see feelings.js. The important ones stay until they are seen to or waved away. The others come up now and then, and go by themselves.
// The layer lies under the panels and lets every finger through to the map: tools.js asks tap() what was meant.
import { h, icon, setText } from '../dom.js';

const MOST = 14; // important ones in view at once; those that would cover an earlier one wait as well
const SHOWN = 7, REST = 120, PAUSE = [10, 24]; // seconds: how long one that comes and goes is up, how long the same one keeps away, and between any two
const SMALL = 34; // width of a sign from far away: only its picture

/**
 * waved: keys the player has waved away before, onWave(keys): these now.
 * An item: { id, keys, look, icon, text, count, keep, at(), open() }. keys: what it is about, waving it away hides it until all of that is over. look: the class. at(): { x, y, visible } on the screen, or null.
 * find(): for what somebody says: looks for a speaker, whose words are then in text.
 */
export function createPops(layer, { waved = [], onWave }) {
  const hidden = new Set(waved), up = new Map(), last = new Map(); // up: id -> { item, el, w, h, x, y, until, on, small }, last: id -> when it was up
  let items = [], clock = 0, next = 3, wide = null; // wide: { id, until }: tapped from far away, so it says what it means

  function build(item) {
    const words = h('span', { class: 'pop-text' }), count = h('b', { class: 'pop-count' }), el = h('div', { class: `pop ${item.look} ${item.keep ? 'keep' : ''}` }, icon(item.icon), words, count, item.keep && icon('close', 'pop-close'));
    layer.append(el);
    return { el, words, count, x: NaN, y: NaN, on: true, small: false, until: item.keep ? Infinity : clock + SHOWN };
  }
  function write(p, item) {
    p.item = item;
    if (p.text === item.text && p.n === item.count) return;
    p.text = item.text; p.n = item.count; setText(p.words, item.text); setText(p.count, item.count > 1 ? String(item.count) : ''); p.count.hidden = !(item.count > 1);
    p.w = 0;
  }
  function drop(id) { up.get(id)?.el.remove(); up.delete(id); }

  /** Everything there is to say now, the most important first. */
  function set(list) {
    const known = new Set(list.flatMap(i => i.keys)), was = hidden.size;
    for (const key of hidden) if (!known.has(key)) hidden.delete(key); // it is over, so the next time counts again
    if (hidden.size !== was) onWave([...hidden]);
    items = list.filter(i => i.keys.some(k => !hidden.has(k)));
    const here = new Map(items.map(i => [i.id, i]));
    for (const [id, p] of up) { const item = here.get(id); if (!item || item.look !== p.item.look || item.keep !== p.item.keep) drop(id); else write(p, item); }
  }
  /** One of those that come and go, somewhere in view. */
  function call() {
    const free = items.filter(i => !i.keep && !up.has(i.id) && !(clock - last.get(i.id) < REST) && (i.find?.(), i.at()?.visible));
    const item = free[Math.floor(Math.random() * free.length)];
    if (!item) return;
    last.set(item.id, clock); const p = build(item); up.set(item.id, p); write(p, item);
  }
  /** Before every picture. on: nothing else is going on. far: seen from so far away that signs are only small pictures. */
  function frame(dt, { on, far }) {
    if (layer.hidden === on) layer.hidden = !on;
    if (!on) return;
    clock += dt;
    if ((next -= dt) <= 0) { next = PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]); call(); if (Math.random() < 0.3) call(); }
    if (wide?.until < clock) wide = null;
    let n = 0; const kept = [], seen = new Set();
    for (const item of items) {
      let p = up.get(item.id);
      if (!p && (!item.keep || n >= MOST)) continue;
      if (p?.until < clock) { drop(item.id); continue; }
      let at = item.at();
      if (item.keep && item.find && !at?.visible) { item.find(); at = item.at(); }
      if (!at?.visible || item.keep && ++n > MOST) continue;
      if (!p) { p = build(item); up.set(item.id, p); }
      write(p, item);
      const small = Boolean(far && item.keep && wide?.id !== item.id);
      if (p.small !== small) { p.small = small; p.el.classList.toggle('small', small); p.w = 0; }
      if (!p.on) { p.on = true; p.el.hidden = false; }
      if (!p.w) { p.w = small ? SMALL : p.el.offsetWidth; p.h = p.el.offsetHeight; }
      const x = Math.round(at.x), y = Math.round(at.y);
      if (kept.some(k => Math.abs(k.x - x) < (k.w + p.w) / 2 + 3 && y - p.h < k.y + 3 && k.y - k.h < y + 3)) continue; // one on top of another reads as neither
      if (p.x !== x || p.y !== y) { p.x = x; p.y = y; p.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`; }
      kept.push(p); seen.add(item.id);
    }
    for (const [id, p] of up) if (p.on && !seen.has(id)) { p.on = false; p.el.hidden = true; }
  }
  const under = (x, y) => layer.hidden ? undefined : [...up.values()].find(p => p.on && Math.abs(x - p.x) < p.w / 2 + 5 && y > p.y - p.h - 14 && y < p.y + 4);
  /** What a tap does here: a sign from far away first says what it means, the cross waves it away, and anything else opens what it is about. false: nothing is here. */
  function tap(x, y) {
    const p = under(x, y);
    if (!p) return false;
    const { item } = p;
    if (p.small) wide = { id: item.id, until: clock + 8 };
    else if (item.keep && x > p.x + p.w / 2 - 30) { for (const k of item.keys) hidden.add(k); onWave([...hidden]); items = items.filter(i => i !== item); drop(item.id); }
    else item.open();
    return true;
  }
  return { set, frame, tap, over: (x, y) => Boolean(under(x, y)) };
}
