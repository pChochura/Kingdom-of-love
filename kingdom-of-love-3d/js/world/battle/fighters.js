// Draws a battle: everybody who takes part, arrows, dust over what is hit, and the flag. battle-scene.js says who is where; nothing is decided here.
import * as THREE from 'three';
import { PALETTE as P, matte, rngFrom, box, cone, bake, group } from '../kit.js';
import { ACCENTS, BOTTOMS, CLOTHES, HAIRS, HAIR_COLORS, HATS, M, SKINS, T, TOPS, createCrowd, ink, newBody, pose } from '../person.js';
import { misty } from '../figures.js';
import { MINE, MOST_A_SIDE, at } from './battle-scene.js';

const MOST = MOST_A_SIDE * 2 + 20, ARROWS = 24, PUFFS = 38, SMOKES = 12, HITS = 2, TAU = Math.PI * 2;
const DUST = new THREE.Color('#d8c39c'), SMOKE = new THREE.Color('#6d6660');
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export function createFighters(scene) {
  const crowd = createCrowd(scene, MOST), bodies = Array.from({ length: MOST }, newBody);
  // The materials are copies: three rebuilds programs when different kinds of meshes share one.
  const wood = misty(matte.clone()), shaft = bake(group(box(0.008, 0.008, 0.13, P.woodDark), box(0.022, 0.003, 0.03, P.cream, [0, 0.003, -0.055]), cone(0.01, 0.03, '#b9c3cc', [0, -0.011, 0.075], { sides: 4, rot: [Math.PI / 2, 0, 0] })));
  const arrows = new THREE.InstancedMesh(meshIn(shaft).geometry, wood, ARROWS);
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), misty(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false })), PUFFS * HITS);
  for (let i = 0; i < PUFFS * HITS; i++) puffs.setColorAt(i, DUST);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2, 7, 1).translate(0.17, 0, 0), misty(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }))), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.95, 6).translate(0, 0.475, 0), misty(new THREE.MeshStandardMaterial({ color: P.woodDark, roughness: 0.9 })));
  const flag = new THREE.Group(); flag.add(cloth, pole); pole.castShadow = cloth.castShadow = true;
  const parts = [arrows, puffs, flag];
  for (const o of parts) { o.visible = false; o.frustumCulled = false; scene.add(o); }
  function meshIn(root) { let found = null; root.traverse(o => { if (o.isMesh) found ??= o; }); return found; }

  let play = null, ground = null, last = 0;
  /** What somebody wears: soldiers their armour in the colour of their ruler, everybody else what they had on. */
  function dress(b, { side, color, nr }) {
    const r = rngFrom(nr * 7919 + 17), pick = a => a[Math.floor(r() * a.length)], woman = (r(), r() < 0.5);
    Object.assign(b, newBody(), { skin: pick(SKINS), hairColor: pick(HAIR_COLORS), top: pick(TOPS), bottom: pick(BOTTOMS), accent: pick(ACCENTS), size: 1.08 + r() * 0.12 });
    if (side !== 'folk') return Object.assign(b, { dress: CLOTHES.armour, hat: HATS.helmet, hair: HAIRS.short, top: ink(color === MINE ? '#7c8792' : '#454a57'), bottom: BOTTOMS[1], accent: ink(color), size: 1.2 });
    return Object.assign(b, { hair: woman ? pick([HAIRS.long, HAIRS.bun]) : pick([HAIRS.short, HAIRS.beard]), dress: woman && r() < 0.6 ? CLOTHES.dress : r() < 0.5 ? CLOTHES.apron : CLOTHES.trousers, hat: r() < 0.5 ? woman ? HATS.scarf : HATS.straw : HATS.none });
  }
  /** staged: from stage(). height(x, z): of the ground. */
  function begin(staged, height) {
    play = staged; ground = height; last = 0;
    play.actors.slice(0, MOST).forEach((one, i) => dress(bodies[i], one));
    flag.position.set(play.flag.x, ground(play.flag.x, play.flag.z), play.flag.z); flag.visible = true;
  }
  function end() { play = null; crowd.show(0); for (const o of parts) o.visible = false; }

  const spot = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), m4 = new THREE.Matrix4(), way = new THREE.Vector3(), AHEAD = new THREE.Vector3(0, 0, 1), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
  /** Everybody as they are at second t of the scene. */
  function update(t) {
    if (!play) return;
    const dt = clamp(t - last, 0, 0.2); last = t;
    let n = 0;
    play.actors.slice(0, MOST).forEach((one, i) => {
      const b = bodies[i], now = at(one.track, t), fresh = b.scale < 0.02; // just come into sight: no gliding into the pose
      b.x = now.x; b.z = now.z; b.scale = now.s; b.speed = now.speed; b.hold = T[now.hold]; b.clock = t + one.beat;
      if (b.scale < 0.02) return;
      const y = one.post ?? ground(b.x, b.z), yaw = now.yaw ?? (now.face ? Math.atan2(now.face.x - b.x, now.face.z - b.z) : b.yaw), k = fresh ? 1 : Math.min(1, dt * 9);
      b.y += (y - b.y) * (fresh ? 1 : Math.min(1, dt * 14)); b.yaw += (yaw - b.yaw - TAU * Math.round((yaw - b.yaw) / TAU)) * k;
      pose(b, fresh ? 1 : dt, now.motion ? M[now.motion] : M.idle);
      crowd.draw(n++, b);
    });
    crowd.show(n);
    // Arrows fly in an arch and stay where they fell for a moment.
    n = 0;
    for (const a of play.arrows) {
      const k = (t - a.t) / a.long;
      if (k < 0 || t > a.t + a.long + 2.5 || n === ARROWS) continue;
      const u = Math.min(k, 1), high = 0.5, y1 = ground(a.x1, a.z1) + 0.03, y = a.y0 + (y1 - a.y0) * u + high * 4 * u * (1 - u);
      way.set(a.x1 - a.x0, y1 - a.y0 + high * 4 * (1 - 2 * u), a.z1 - a.z0).normalize();
      arrows.setMatrixAt(n++, m4.compose(spot.set(a.x0 + (a.x1 - a.x0) * u, y, a.z0 + (a.z1 - a.z0) * u), turn.setFromUnitVectors(AHEAD, way), size.setScalar(1)));
    }
    arrows.count = n; arrows.visible = n > 0; arrows.instanceMatrix.needsUpdate = true;
    // Dust bursts out of what is hit; smoke hangs over it a little longer.
    let any = false;
    play.hits.slice(0, HITS).forEach((hit, h) => {
      for (let i = 0; i < PUFFS; i++) {
        const smoke = i < SMOKES, k = (t - hit.t) / (smoke ? 3.6 : 1.5), a = i * 2.4, id = h * PUFFS + i;
        if (k <= 0 || k >= 1) { puffs.setMatrixAt(id, NONE); continue; }
        any = true;
        const r = smoke ? 0.14 : 0.24 + (0.3 + i % 3 * 0.1) * Math.sqrt(k), y = smoke ? 0.55 + k * 1.2 + (i % 5) * 0.11 : 0.06 + (i % 7) * 0.12 + 0.18 * k, wide = Math.sin(Math.sqrt(k) * Math.PI) * (smoke ? 0.14 : 0.12 + i % 4 * 0.035) + 0.001;
        puffs.setColorAt(id, smoke ? SMOKE : DUST);
        puffs.setMatrixAt(id, m4.compose(spot.set(hit.x + Math.sin(a) * r + (smoke ? k * 0.3 : 0), y, hit.z + Math.cos(a) * r), turn.identity(), size.setScalar(wide)));
      }
    });
    puffs.visible = any; if (any) puffs.instanceMatrix.needsUpdate = puffs.instanceColor.needsUpdate = true;
    // The flag comes down, and another one goes up.
    const { from, to } = play.flag, k = to ? t - play.flag.t : -1, high = k < 0 ? 1 : k < 1.2 ? 1 - k / 1.2 : clamp((k - 1.2) / 1.4, 0, 1), p = cloth.geometry.attributes.position;
    cloth.material.color.set(k > 1.2 ? to : from); cloth.position.y = 0.2 + 0.63 * high;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(t * 5 - p.getX(i) * 14) * 0.09 * p.getX(i) / 0.34);
    p.needsUpdate = true; cloth.geometry.computeVertexNormals();
  }
  /** Call right before world.warmUp(), so that the shaders are ready before play; then end(). */
  function warm() { crowd.warm(); for (const o of parts) o.visible = true; arrows.count = 1; }
  return { begin, update, end, warm };
}
