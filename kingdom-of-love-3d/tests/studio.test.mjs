// The camera of the film studio, see film/studio/shot.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileOf, lightAt, PACES, poseAt, secondsOf, shotFrom, towards } from '../film/studio/shot.js';

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const shot = (points, more) => shotFrom({ points: points.map(([t, x, rest]) => ({ t, at: [x, 2, 0], ...rest })), ...more });

test('the camera is at every point at its second, whatever the way there', () => {
  for (const move of ['smooth', 'straight', 'cut']) for (const pace of PACES) {
    const s = shot([[0, 0, { move, pace }], [1, 5, { move, pace }], [4, -2, { move, pace }], [6, 9]]);
    for (const p of s.points) near(poseAt(s, p.t).at[0], p.at[0]);
    assert.equal(secondsOf(s), 6); near(poseAt(s, 99).at[0], 9); near(poseAt(s, -1).at[0], 0);
  }
});
test('a curve has no jerk at a point, and a cut stands still until the next one', () => {
  const s = shot([[0, 0], [1, 5], [4, -2], [6, 9]]), speed = t => (poseAt(s, t + 1e-4).at[0] - poseAt(s, t).at[0]) / 1e-4;
  for (const t of [1, 4]) near(speed(t - 2e-4), speed(t + 1e-4), 0.02);
  const c = shot([[0, 0, { move: 'cut' }], [2, 5], [3, 6]]); near(poseAt(c, 1.99).at[0], 0); near(poseAt(c, 2).at[0], 5);
});
test('a soft start stands still at first', () => {
  const s = shot([[0, 0, { move: 'straight', pace: 'start' }], [1, 10]]); assert.ok(poseAt(s, 0.01).at[0] < 0.01); near(poseAt(s, 0.999).at[0], 9.99, 1e-3);
});
test('it turns the short way round', () => {
  const s = shot([[0, 0, { yaw: 3.1 }], [1, 0, { yaw: -3.1 }]]), { yaw } = poseAt(s, 0.5); near(Math.cos(yaw), -1, 1e-6);
});
test('with a spot to look at, it looks there all the way', () => {
  const s = shot([[0, -6], [2, 0.5, {}], [4, 6]], { aim: [0, 1, -5] });
  for (let t = 0; t <= 4; t += 0.25) { const p = poseAt(s, t), want = towards(p.at, s.aim); near(p.yaw, want.yaw); near(p.pitch, want.pitch); }
});
test('a file changed by hand cannot break the Studio', () => {
  for (const bad of [null, 7, {}, { points: 'x' }, { points: [{ at: [1, NaN, 2] }, null] }, { look: { season: 'x', hour: 'y' }, shape: 'z', aim: [1] }]) { const s = shotFrom(bad); assert.equal(poseAt(s, 0), null); assert.equal(s.look.season, 'summer'); assert.equal(s.shape, '9:16'); }
  assert.deepEqual(shot([[5, 1], [3, 0]]).points.map(p => p.t), [0, 2]); assert.equal(fileOf('../../Żółw / harbour'), 'zow-harbour');
});
test('the light goes round the clock without a jump', () => {
  assert.deepEqual(lightAt(6), [0, null]); assert.deepEqual(lightAt(20), [1, null]); near(lightAt(20.01)[1], 0.2, 0.01); near(lightAt(5.99)[1], 0.85, 0.01); near(lightAt(0)[1], lightAt(24)[1]);
});
