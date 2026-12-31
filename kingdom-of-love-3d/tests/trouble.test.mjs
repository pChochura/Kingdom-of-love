import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { ours, steady } from '../js/trouble.js';
import { sumsOf } from '../js/online/sums.js';
import { busyDay, dice, lateSave, load } from './player.mjs';

test('pictures go on after a mistake, and one that stays is told once', () => {
  mock.method(console, 'error', () => {});
  let fails = false, told = 0, now = 0;
  const picture = steady(() => { if (fails) throw new Error('no'); }, () => told++, { most: 5, calm: 1000 });
  const some = n => { for (let i = 0; i < n; i++) picture(now += 16); };
  fails = true; some(4); assert.equal(told, 0);
  now += 2000; some(4); assert.equal(told, 0, 'forgiven after a while');
  fails = false; some(10); fails = true; some(1); assert.equal(told, 1, 'a few good ones in between do not count');
  some(50); assert.equal(told, 1);
  mock.restoreAll();
});

test('only mistakes of the game are told', () => {
  const home = 'https://game.example', error = Object.assign(new Error('x'), { stack: `Error: x\n at ${home}/js/ui/ui.js:1:1` });
  assert.ok(ours({ type: 'error', error, filename: '' }, home));
  assert.ok(ours({ type: 'unhandledrejection', reason: error }, home));
  assert.ok(!ours({ type: 'error', error: Object.assign(new Error('x'), { stack: 'at chrome-extension://abc/x.js' }), filename: 'chrome-extension://abc/x.js' }, home));
  assert.ok(!ours({ type: 'unhandledrejection', reason: Object.assign(new Error('x'), { name: 'AbortError', stack: error.stack }) }, home));
  assert.ok(!ours({ type: 'unhandledrejection', reason: undefined }, home));
});

test('a sum does not mind the order, the clock of a journey, nor how sums used to be made', async () => {
  const a = { name: 'A', save: { day: 3, figures: [{ x: 1, y: 2 }], voyages: [{ left: 5, seen: 100 }] } }, b = { save: { voyages: [{ seen: 900, left: 5 }], figures: [{ y: 2, x: 1 }], day: 3 }, name: 'A' };
  const { sum, is } = await sumsOf(a);
  assert.equal((await sumsOf(b)).sum, sum);
  assert.ok(is(sum)); assert.ok(!is(undefined));
  assert.notEqual((await sumsOf({ ...a, name: 'B' })).sum, sum);
  // What the version before this one kept for a.
  const old = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('{"name":"A","save":{"day":3,"figures":[{"x":1,"y":2}],"voyages":[{"left":5}]}}'))).toString('hex').slice(0, 24);
  assert.ok(is(old));
});

test('every battle of the night has its own line in the news', () => {
  const g = load(lateSave()), roll = dice(5); let battles = 0;
  for (let i = 0; i < 40; i++) {
    const { report } = busyDay(g, roll, undefined, 300000);
    for (const facts of g.rivals.takeBattles()) { battles++; assert.equal(report.lines.filter(l => l.kind === 'battle' && l.army === facts.army).map(l => l.text).join(), facts.text); }
  }
  assert.ok(battles > 3, `only ${battles} battles`);
});

test('what only waits for money is told from what is held back', () => {
  const g = load(lateSave()), f = g.figures.find(f => f.type === 'House' && !g.upgradeInfo(f).reason && g.upgradeInfo(f).cost);
  assert.equal(g.upgradeInfo(f).poor, false);
  g.money = 0;
  assert.deepEqual([g.upgradeInfo(f).ok, g.upgradeInfo(f).poor], [false, true]);
  const free = g.places('Tree')[0], held = g.moveOffer(f, f.x, f.y);
  assert.ok(held.reason && !held.poor, 'it already stands there');
  assert.equal(g.moveOffer(f, ...free).poor, Boolean(g.moveOffer(f, ...free).cost) && !g.obstacle('House', ...free));
});
test('ideas searched for in small steps are the same as those found in one go', () => {
  const g = load(lateSave()), search = g.adviceInSteps(); let steps = 0, step;
  assert.ok(g.crews, 'too few people: here every step is dear');
  do { step = search.next(); steps++; } while (!step.done);
  assert.ok(step.value.length); assert.deepEqual(step.value, g.advice);
  assert.ok(steps > g.figures.length, 'one step at most for each figure');
});
