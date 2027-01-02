// Words over the map: what a figure reaches, and the names of the islands.
import { tr, tx } from '../../language/lang.js';
import { clamp, h, icon } from '../dom.js';

/** Words over the board. */
export function addNames(ui) {
  const { mapButton, tips, mapNames, hereSign } = ui;
  const about = land => tx`About ${land.name}`;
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
  /** The names on the map: [{ land, text, kind: 'home' | 'mine' | 'other', season, x, y }], those that matter most first. season: its id, on islands of the player. Each leads to what there is to know about its land, see showIsland().
   *  A tap reaches the canvas below, see nameAt(); the keyboard presses them. */
  function setNames(list) {
    const here = new Set(list.map(n => n.land)), kept = [];
    for (const [land, s] of signs) if (!here.has(land)) { s.el.remove(); signs.delete(land); }
    for (const { land, text, kind, season, x, y } of list) {
      let s = signs.get(land);
      if (!s) { s = { el: h('button', { type: 'button', 'aria-label': about(land), onclick: () => ui.showIsland(land) }) }; signs.set(land, s); mapNames.append(s.el); }
      if (s.text !== text || s.kind !== kind || s.season !== season) { Object.assign(s, { text, kind, season }); s.el.className = `map-name ${kind}`; s.el.replaceChildren(...kind === 'home' ? [icon('home')] : [], ...season ? [icon(season)] : [], tr(text), icon('info', 'name-info')); s.el.hidden = false; s.w = s.el.offsetWidth; }
      // On the island, or else a little above or below it.
      const near = clamp(x, s.w / 2 + 6, innerWidth - s.w / 2 - 6), spots = [0, 28, -28].map(by => ({ x: Math.round(near), y: Math.round(y + by), w: s.w })), room = spots.find(at => kept.every(k => Math.abs(k.y - at.y) > 26 || Math.abs(k.x - at.x) > (k.w + at.w) / 2 + 4)), at = room ?? spots[0], free = Boolean(room);
      if (free) kept.push(at);
      if (s.el.hidden === free) s.el.hidden = !free;
      const move = `translate3d(${at.x}px, ${at.y}px, 0) translate(-50%, -50%)`;
      if (s.move !== move) s.el.style.transform = s.move = move;
    }
  }
  /** The land whose name is at a point of the screen, or undefined. A little beside and below it counts too, but not above: there lies the land, and a tap on it means something else. */
  const nameAt = (x, y) => [...signs].find(([, { el }]) => { if (el.hidden) return false; const r = el.getBoundingClientRect(); return x > r.left - 6 && x < r.right + 6 && y > r.top && y < r.bottom + 6; })?.[0];
  let here = null, hereNow = ''; // the land that the sign at the top names, and what it says
  /** The land the player looks at from close up: { land, text, season }, or null. Its sign leads where its name on the map does. */
  function setHere(next) {
    const now = next ? `${next.land.name} ${next.text} ${next.season}` : ''; here = next?.land ?? null; ui.landInView = here;
    if (now === hereNow) return;
    hereNow = now; hereSign.hidden = !next;
    if (next) { hereSign.replaceChildren(...next.season ? [icon(next.season)] : [], h('span', {}, next.text), icon('info', 'name-info')); hereSign.setAttribute('aria-label', about(next.land)); }
  }
  hereSign.addEventListener('click', () => here && ui.showIsland(here));
  const setMap = on => mapButton.setAttribute('aria-pressed', String(on));
  Object.assign(ui, { setLabels, setNames, nameAt, setHere, setMap });
}
