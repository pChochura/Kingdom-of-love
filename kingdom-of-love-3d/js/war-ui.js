// What stands over a battle of Warlord: a banner over every group, the orders, how likely it is won, and how it went. war.js says what to show; see war.css.
import { h, button, iconButton, setText } from './dom.js';
import { tx } from './lang.js';
import { HOLDING, TIME_UP, LANDING } from './battle.js';

const mark = d => { const s = h('span', { class: 'war-kind', 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`; return s; };
const MARKS = {
  spear: '<path d="M5 20L16 8"/><path d="M14.500 5.500L20 3.500 18.500 9.500z" fill="currentColor"/>',
  archer: '<path d="M8 2.500c9 3 9 16 0 19"/><path d="M8 2.500v19" stroke-width="1.200"/><path d="M3 12h17M17 9l3 3-3 3" stroke-width="1.800"/>',
  rider: '<path d="M6 21c-1-8 1-13 6-15l1-3 2 3c3 1 4 4 5.500 7l-2.500 2-4-2.500c-1 3 1 5 1 8.500z" fill="currentColor" stroke-width="1.200"/>',
  ram: '<path d="M3 11h15" stroke-width="5"/><path d="M20.500 8.500v5"/><circle cx="7" cy="18" r="2"/><circle cx="15" cy="18" r="2"/>',
};
const NAMES = { spear: 'Spearmen', archer: 'Archers', rider: 'Riders', ram: 'Rams' };
const ONE = { spear: 'spearman', archer: 'archer', rider: 'rider', ram: 'ram' };
const BEATS = { spear: 'strong against riders, weak against archers', archer: 'strong against spearmen, weak against riders', rider: 'strong against archers, weak against spearmen', ram: 'breaks walls and gates' };
const ORDERS = [['hold', 'Hold', 'H', 'Stay and raise the shields'], ['charge', 'Charge', 'C', 'Go for the nearest enemy'], ['back', 'Fall back', 'F', 'To the square, to take heart again'], ['protect', 'Protect', 'P', 'Guard the place around them']];
const SPOTS = [['beach', 'Beach'], ['gate', 'Gate'], ['tower', 'Tower'], ['square', 'Square']];

export function createWarUI({ root, openDialog }) {
  /** Which attack to try. */
  function askFoe(foes, onPick, onLeave) {
    root.classList.add('battling');
    const dialog = openDialog({ title: 'Test battle', cls: 'dialog-foes', onDismiss: onLeave, onBack: () => { dialog.shut(); onLeave(); }, body: h('div', { class: 'dialog-body' },
      h('p', { class: 'describe' }, 'You lead 34 soldiers in four groups. Place them, then give orders while they fight. Nothing here touches your kingdoms.'),
      h('div', { class: 'war-foes' }, foes.map(f => h('button', { type: 'button', class: 'war-foe', onclick: () => { dialog.shut(); onPick(f); } }, h('b', {}, f.name), h('span', {}, f.text), h('span', { class: 'war-army' }, f.groups.map(([kind, n]) => h('span', {}, mark(MARKS[kind]), h('span', {}, `${n} ${n === 1 ? ONE[kind] : NAMES[kind].toLowerCase()}`)))))))) });
  }

  /** The battle itself. Returns { show(state), move(places), fresh(battle), end(result), close() }. */
  function showWar({ foe, groups, battle: first, onChoose, onOrder, onSpot, onStart, onPause, onPace, onSkip, onLeave }) {
    let battle = first, onFoe = () => {}, fast = false, wide = null;
    const words = h('p', { class: 'war-words', 'aria-live': 'polite' }), chance = h('p', { class: 'war-chance' }), goal = h('div', { class: 'war-goal' }, h('i')), clock = h('span', { class: 'war-clock' });
    const flags = battle.groups.map(g => {
      const count = h('b'), heart = h('i'), flag = h('button', { type: 'button', class: `war-flag ${g.side ? 'theirs' : 'ours'}`, hidden: true, style: g.side ? `--side: ${foe.color}` : null, onclick: () => g.side ? onFoe(g.nr) : onChoose(g.nr) }, !g.side && h('kbd', {}, String(g.nr + 1)), mark(MARKS[g.kind]), count, h('span', { class: 'war-heart' }, heart));
      return { flag, count, heart };
    });
    const orders = h('div', { class: 'war-row', role: 'group', 'aria-label': 'Orders' }, ORDERS.map(([id, name, key, hint]) => h('button', { type: 'button', class: 'btn btn-wood war-order', title: hint, onclick: () => onOrder(id) }, h('span', {}, name), h('kbd', {}, key))));
    const spots = h('div', { class: 'war-row', role: 'group', 'aria-label': 'Places' }, SPOTS.map(([id, name]) => button('btn-plain war-spot', name, () => onSpot(id))));
    const cards = h('div', { class: 'war-cards', role: 'group', 'aria-label': 'Your groups' }, battle.groups.filter(g => !g.side).map(g => { const count = h('span'), card = h('button', { type: 'button', class: 'war-card', onclick: () => onChoose(g.nr) }, h('kbd', {}, String(g.nr + 1)), mark(MARKS[g.kind]), count); return Object.assign(card, { count }); }));
    const start = button('btn-rose', 'Start', onStart, 'flag'), captain = button('btn-plain', 'Let the captain lead', onSkip), stop = button('btn-plain', 'Pause', onPause), pace = button('btn-plain', 'Double speed', () => { fast = !fast; pace.setAttribute('aria-pressed', String(fast)); onPace(fast); }, null, { 'aria-pressed': 'false' }), skip = button('btn-plain', 'Skip', onSkip);
    const before = h('div', { class: 'war-row' }, captain, start), during = h('div', { class: 'war-row' }, stop, pace, skip);
    const top = h('div', { class: 'war-top' }, h('div', { class: 'war-title' }, h('b', {}, foe.name), clock, iconButton('war-leave', 'Leave the battle', 'close', onLeave)), chance, goal);
    const bottom = h('div', { class: 'war-bottom' }, words, cards, orders, spots, before, during), layer = h('div', { class: 'war' }, flags.map(f => f.flag), top, bottom);
    root.classList.add('battling'); root.append(layer);

    const men = n => `${n} ${n === 1 ? 'soldier' : 'soldiers'}`;
    const doing = g => g.broken ? 'fleeing' : !g.order ? 'on their own' : { hold: 'holding', charge: 'charging', back: 'falling back', protect: 'protecting' }[g.order.kind];
    function show({ battle: b, phase, chosen, paused, odds, onFoe: go }) {
      battle = b; onFoe = go; const g = chosen === null ? null : b.groups[chosen], placing = phase === 'place', fighting = phase === 'fight';
      flags.forEach((f, i) => {
        const o = b.groups[i]; setText(f.count, String(o.left)); f.heart.style.width = `${Math.max(0, Math.round(o.courage * 100))}%`;
        f.flag.classList.toggle('chosen', chosen === i); f.flag.classList.toggle('broken', o.broken); f.flag.classList.toggle('loaded', o.loot);
        f.flag.disabled = o.side ? chosen === null || !fighting : o.broken;
        const label = o.side ? tx`${NAMES[o.kind]} of the enemy: ${men(o.left)}` : tx`Group ${i + 1}, ${NAMES[o.kind]}: ${men(o.left)}, courage ${Math.max(0, Math.round(o.courage * 100))}%, ${doing(o)}`;
        if (f.label !== label) { f.label = label; f.flag.setAttribute('aria-label', label); }
      });
      [...cards.children].forEach((c, i) => { const o = b.groups[i]; setText(c.count, String(o.left)); c.setAttribute('aria-pressed', String(chosen === i)); c.disabled = o.broken || !o.left; c.setAttribute('aria-label', flags[i].label); });
      orders.hidden = !(fighting && g); spots.hidden = !g; before.hidden = !placing; during.hidden = !fighting || Boolean(g); cards.hidden = !(placing || fighting);
      setText(stop.lastChild, paused ? 'Go on' : 'Pause');
      setText(words, g ? placing ? tx`${NAMES[g.kind]}: ${BEATS[g.kind]}. Tap a place for them.` : 'Time stands still. Give an order, or tap a place, a house to protect or an enemy to charge.'
        : placing ? 'Choose a group to place it.' : phase === 'over' ? '' : paused ? 'Paused.' : b.time < LANDING ? 'They are coming ashore!' : 'Tap a group to give it an order.');
      if (placing) setText(chance, odds === null ? 'Working out your chance…' : odds < 0.05 ? 'Without further orders you would hardly ever win.' : odds > 0.95 ? 'Without further orders you would almost always win.' : tx`Without further orders you would win about ${Math.round(odds * 10)} out of 10 times.`);
      const held = !placing && !foe.raid && b.held > 0; chance.hidden = !placing && !held; goal.hidden = !held;
      if (held) { setText(chance, 'They are taking the square!'); goal.firstChild.style.width = `${Math.min(100, b.held / HOLDING * 100)}%`; }
      const s = placing ? 0 : Math.floor(b.time); clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; clock.classList.toggle('late', b.time > TIME_UP + LANDING);
    }
    function move(places) {
      const taken = []; wide ??= flags.map(() => 0);
      places.forEach((p, i) => {
        const { flag } = flags[i]; flag.hidden = !p.on; if (!p.on) return;
        let y = p.y - 10; const x = Math.max(44, Math.min(innerWidth - 44, p.x)); for (let k = 0; k < 6; k++) { const hit = taken.find(t => Math.abs(t.x - x) < 80 && Math.abs(t.y - y) < 40); if (!hit) break; y = hit.y - 41; } // one above the other
        taken.push({ x, y }); wide[i] = wide[i] ? wide[i] + (y - wide[i]) * 0.25 : y;
        flag.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(wide[i])}px, 0) translate(-50%, -100%)`;
      });
    }
    function end({ battle: b, foe, odds, houses, again, other, leave }) {
      const { result } = b, ours = b.groups.filter(g => !g.side), hurt = ours.reduce((n, g) => n + result.down[g.nr], 0), theirs = b.groups.filter(g => g.side).reduce((n, g) => n + result.down[g.nr], 0);
      const title = !b.won ? 'You held out!' : foe.raid ? 'They got away with loot' : 'They hold the square', orders = b.orders.length;
      const dialog = openDialog({ title, cls: 'dialog-foes', dismissible: false, onBack: () => { dialog.shut(); other(); }, body: h('div', { class: 'dialog-body' },
        h('p', { class: 'describe' }, orders === 1 ? tx`You gave 1 order in ${Math.round(b.time)} seconds.` : orders ? tx`You gave ${orders} orders in ${Math.round(b.time)} seconds.` : 'The captain led the battle without you.', ' ', odds === null ? '' : tx`Without orders you would have won about ${Math.round(odds * 10)} out of 10 times.`),
        h('ul', { class: 'lines' }, [tx`Yours who need rest: ${hurt} of ${ours.reduce((n, g) => n + g.size, 0)}`, tx`Theirs: ${theirs} of ${b.groups.filter(g => g.side).reduce((n, g) => n + g.size, 0)}`, foe.raid && (houses.length ? tx`Plundered: ${houses.join(', ')}` : 'No house was plundered.'), foe.raid && result.loot > 0 && tx`They took ${Math.round(result.loot * 100)}% of what they came for.`].filter(Boolean).map(t => h('li', { class: 'line' }, t)))),
        actions: [{ label: 'Leave', cls: 'btn-plain', run: leave }, { label: 'Another attack', cls: 'btn-plain', run: other }, { label: 'Fight again', cls: 'btn-rose', run: again, focus: true }] });
    }
    return { show, move, end, fresh: b => { battle = b; }, close() { layer.remove(); root.classList.remove('battling'); } };
  }
  return { askFoe, showWar };
}
