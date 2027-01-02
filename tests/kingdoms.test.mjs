// What a player must never lose: undo takes back all of a step, a save holds all of a kingdom, and a broken save is refused and not half read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apart } from '../js/rules/land/lands.js';
import { STEPS, busyDay, copyOf, dice, lateSave, load, saved } from './player.mjs';

const SAVES = { young: () => saved('young'), hard: () => saved('hard'), grown: () => saved('grown'), late: lateSave };

for (const [name, make] of Object.entries(SAVES)) {
  test(`${name}: undo takes back all of a step`, () => {
    const g = load(make()), roll = dice(11), done = new Set();
    for (let day = 0; day < 6; day++) {
      for (const [step, run] of Object.entries(STEPS)) for (let i = 0; i < 4; i++) {
        g.money = Math.max(g.money, 5000);
        const was = copyOf(g);
        if (run(g, roll)) { done.add(step); assert.ok(g.undo(), `${step}: nothing to undo`); }
        assert.deepEqual(copyOf(g), was, `${step} on day ${g.day}`);
      }
      busyDay(g, roll);
    }
    assert.ok(done.size >= 6, `only tried ${[...done]}`);
  });

  test(`${name}: a kingdom that was saved and opened goes on like the one that was not`, () => {
    const g = load(make()), roll = dice(3);
    for (let i = 0; i < 12 && !g.over; i++) {
      const before = copyOf(g), [again, after] = apart(() => { const other = load(before), again = copyOf(other); other.nextDay(); return [again, copyOf(other)]; });
      assert.deepEqual(again, before, `day ${g.day}: opening it changes something`);
      g.nextDay();
      assert.deepEqual(copyOf(g), after, `the night to day ${g.day} went another way`);
      busyDay(g, roll);
    }
  });
}

test('siege towers: five in all, and a kingdom that built more while some were away still opens', () => {
  const s = lateSave(), land = s.islands.find(l => l.kind === 'storm'), store = { Stone: 60, Iron: 30, Timber: 60, Food: 100 };
  s.figures.push({ type: 'Landing', x: land.x + land.landing[0], y: land.y + land.landing[1], level: 1 });
  Object.assign(s, { soldiers: 30 }); Object.assign(s.storm, { step: 2, towers: 5, store });
  const g = load(s);
  assert.ok(g.storm.send(20, 5), g.storm.offer(20, 5).reason);
  assert.equal(g.storm.buildTower(), false);
  const more = copyOf(g); more.storm.towers = 1; // what could happen up to 1.8.0
  const again = load(more);
  assert.deepEqual(copyOf(again), more);
  again.storm.recall(); again.nextDay();
  assert.equal(again.storm.towers, 5); assert.equal(again.storm.trip, null);
}); 
test('trading towns sell all their goods, also to a kingdom that makes them and lacks nothing', () => {
  const s = saved('grown');
  for (const r of s.rivals.list) Object.assign(r, { status: 'conquered', lands: [], figures: [], atWar: false, soldiers: 0, request: null });
  const g = load({ ...s, rivals: { ...s.rivals, deals: [], armies: [], visits: [], ports: true } });
  for (const { id, info } of g.rivals.ports) assert.deepEqual(g.rivals.dealOffers(id).filter(o => o.in && o.ok).map(o => o.in.good).sort(), [...info.brings].sort());
  const had = g.flows.in.Fish ?? 0, { in: fish, money } = g.rivals.dealOffers('farhaven').find(o => o.in?.good === 'Fish');
  assert.ok(g.made.Fish && fish.n === 8 && money < 0);
  assert.ok(g.rivals.acceptDeal('farhaven', 'sell-Fish'));
  assert.equal(g.flows.in.Fish, had + 8);
  assert.ok(!g.rivals.ports.some(p => g.rivals.dealOffers(p.id).some(o => o.out?.good === 'Fish')), 'what is bought cannot be sold');
  assert.deepEqual(copyOf(load(copyOf(g))), copyOf(g));
});

test('a save with something broken in it is refused, or it can be played', () => {
  const base = lateSave(), paths = [], values = [null, undefined, -1, 1.5, 1e9, 'x', [], {}, true, '__proto__'];
  (function walk(o, path) {
    if (path.length > 4 || !o || typeof o !== 'object') return;
    for (const key of Object.keys(o).slice(0, Array.isArray(o) ? 2 : undefined)) { paths.push([...path, key]); walk(o[key], [...path, key]); }
  })(base, []);
  let refused = 0, played = 0;
  paths.forEach((path, i) => [0, 5].forEach(more => {
    const s = copyOf(base), value = values[(i + more) % values.length], where = `${path.join('.')} = ${JSON.stringify(value)}`;
    const parent = path.slice(0, -1).reduce((o, key) => o[key], s);
    if (value === undefined) delete parent[path.at(-1)]; else parent[path.at(-1)] = value;
    apart(() => {
      let g;
      try { g = load(s); } catch { refused++; return; }
      if (g.day >= 1e9) return; // a day so far away is allowed, and its night is not worth a check
      played++;
      try { g.nextDay(); load(g); } catch (e) { assert.fail(`${where} was read, then: ${e.stack}`); }
      assert.ok(Number.isFinite(g.money) && Number.isFinite(g.love), `${where}: not a number`);
    });
  }));
  assert.ok(refused > 50 && played > 25, `${refused} refused, ${played} played`);
});
