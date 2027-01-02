// Clouds around the island, wisps of cloud over islands that are still free, and birds.
import * as THREE from 'three';
import { matte, rngFrom } from '../kit.js';
import { flatten } from '../land/plants.js';
import { GEO } from '../land/shape.js';
import { TAU, clamp, smooth } from '../measures.js';
import { scenery } from '../models/nature.js';

const flat = new THREE.Vector3(), at = new THREE.Vector3(), one = new THREE.Vector3(), turn = new THREE.Euler(), quat = new THREE.Quaternion(), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(); // for sums, so that no frame makes new ones

/** Clouds, the wisps over free islands, and birds. */
export function addClouds(world) {
  const { scene, camera, look, nearby } = world;
  // Clouds circle the island beyond its shores and shrink away when they would come between the player and the board.
  const cloudy = matte.clone(); cloudy.emissive = new THREE.Color('#9fb6d8');
  const cloudRng = rngFrom(21), clouds = Array.from({ length: 9 }, (_, i) => ({ a: i / 9 * TAU + cloudRng() * 0.4, r: 18.5 + cloudRng() * 13, y: 3.8 + cloudRng() * 3.6, size: 0.9 + cloudRng() * 0.9, pace: 0.006 + cloudRng() * 0.006, show: 1, x: 0, z: 0 }));
  for (const l of GEO.filter(l => l.rival)) for (const a of [0.8, 3.1, 5]) clouds.push({ ...clouds[clouds.length - 6], a, r: 10 + cloudRng() * 4, x: l.cx, z: l.cz });
  const cloudMeshes = [4, 9, 15].map(seed => { const part = flatten(scenery.cloud(seed))[0], m = new THREE.InstancedMesh(part.geometry, cloudy, clouds.length / 3); m.userData.local = part.matrixWorld.clone(); m.frustumCulled = false; nearby.add(m); return m; });

  // On the map a few wisps of cloud hang around islands that are still free, and drift apart once somebody settles there.
  const veilMeshes = cloudMeshes.map(m => { const v = new THREE.InstancedMesh(m.geometry, cloudy, 96); v.userData.local = m.userData.local; v.frustumCulled = false; v.count = 0; scene.add(v); return v; });
  let veils = []; // { land, l, open, going, puffs }: open: how far they have gone, 0 to 1
  /** has(land): whether there are any. */
  function setVeils(has) {
    const old = new Map(veils.map(v => [v.land, v]));
    veils = GEO.flatMap(l => {
      const some = has(l.land), was = old.get(l.land);
      if (was) { was.going = !some; if (some) was.open = 0; return [was]; }
      if (!some) return [];
      const rng = rngFrom(300 + l.x * 7 + l.y * 13), from = rng() * TAU;
      const puffs = Array.from({ length: 3 }, (_, i) => { const a = from + i / 3 * TAU; return { x: Math.sin(a) * 1.1 * (l.hx + l.margin), z: Math.cos(a) * 1.1 * (l.hz + l.margin), y: 0.9, size: 0.42 + rng() * 0.2, yaw: rng() * TAU, sway: rng() * 9 }; });
      return [{ land: l.land, l, puffs, open: 0, going: false }];
    });
  }
  function moveVeils(t, dt) {
    const counts = [0, 0, 0];
    if (world.wild > 0) for (const v of veils) {
      if (v.going) v.open = Math.min(1, v.open + dt / 3);
      const k = smooth(0.3, 1, world.goneOf(v.land)) * (1 - smooth(0.35, 1, v.open)); if (k < 0.01) continue;
      v.puffs.forEach((p, i) => {
        const mesh = veilMeshes[i % 3], out = 1 + 1.3 * smooth(0, 1, v.open); if (counts[i % 3] === 96) return;
        m4.compose(at.set(v.l.cx + p.x * out + 0.25 * Math.sin(t * 0.13 + p.sway), p.y, v.l.cz + p.z * out + 0.18 * Math.cos(t * 0.11 + p.sway)), quat.setFromEuler(turn.set(0, p.yaw, 0)), one.set(p.size * k, p.size * k * 0.5, p.size * k)).multiply(mesh.userData.local);
        mesh.setMatrixAt(counts[i % 3]++, m4);
      });
    }
    veils = veils.filter(v => v.open < 1);
    veilMeshes.forEach((m, i) => { m.count = counts[i]; m.visible = counts[i] > 0; m.instanceMatrix.needsUpdate = true; });
  }
  /** drift: how far the wind has carried them. */
  function moveClouds(drift, dt) {
    clouds.forEach((c, i) => {
      const a = c.a + drift * c.pace; at.set(c.x + Math.sin(a) * c.r, c.y, c.z + Math.cos(a) * c.r);
      // Where the line from the eye through the cloud meets the ground.
      let hides = world.wild > 0; flat.copy(at).sub(camera.position);
      if (flat.y < -0.01) { const k = -camera.position.y / flat.y; hides = k > 1 && Math.hypot(camera.position.x + flat.x * k - look.x, camera.position.z + flat.z * k - look.z) < 15; }
      if (at.distanceTo(camera.position) < 7) hides = true;
      c.show = clamp(c.show + (hides ? -dt : dt) * 2.2, 0.0001, 1);
      const k = c.size * smooth(0, 1, c.show) + 1e-4, mesh = cloudMeshes[i % 3];
      m4.compose(at, quat.setFromEuler(turn.set(0, a, 0)), one.setScalar(k)).multiply(mesh.userData.local);
      mesh.setMatrixAt(Math.floor(i / 3), m4); mesh.instanceMatrix.needsUpdate = true;
    });
  }

  // Birds: one model, posed once per bird and frame, so the flock costs as many draws as one bird.
  const feathers = matte.clone(), model = scenery.bird(3), birdParts = flatten(model), birds = Array.from({ length: 6 }, (_, i) => ({ a: i < 3 ? i * 0.16 : 3 + i * 0.7, r: i < 3 ? 10.5 + (i % 2) * 0.7 : 12 + i, y: 3.4 + i * 0.35, pace: i < 3 ? 0.17 : -0.1 - i * 0.01 }));
  const birdMeshes = birdParts.map(p => { const m = new THREE.InstancedMesh(p.geometry, feathers, birds.length); m.frustumCulled = false; nearby.add(m); return m; });
  function moveBirds(t, dt) {
    birds.forEach((b, i) => {
      const a = b.a + t * b.pace, dir = Math.sign(b.pace);
      model.userData.tick?.(t * 0.55 + i * 0.37, dt); model.updateMatrixWorld(true);
      at.set(Math.sin(a) * b.r, b.y + Math.sin(t * 0.5 + i) * 0.3, Math.cos(a) * b.r);
      m4.compose(at, quat.setFromEuler(turn.set(0, a + dir * Math.PI / 2, -dir * 0.3, 'YXZ')), one.setScalar(1.7 * (1 - world.wild) + 1e-4)); turn.order = 'XYZ';
      birdMeshes.forEach((m, j) => { m.setMatrixAt(i, m5.multiplyMatrices(m4, birdParts[j].matrixWorld)); m.instanceMatrix.needsUpdate = true; });
    });
  }
  Object.assign(world, { cloudy, setVeils, moveVeils, moveClouds, moveBirds });
}
