// The icon of the game: a small village, built only for this picture from the models, the villagers and the light of the game. Runs in the page, see icon.mjs.
/** size: how many pixels wide it is drawn before it is made smaller. Returns the pictures as data URLs: plain, wide (a quarter more on every side) and framed. */
export async function photograph({ size }) {
const THREE = await import('three'), K = await import('/js/world/kit.js'), { MODELS } = await import('/js/world/models/all.js'), { scenery } = await import('/js/world/models/nature.js'),
  B = await import('/js/world/models/buildings.js'), { createCrowd, newBody, HAIRS, CLOTHES, T } = await import('/js/world/person.js');
const { PALETTE: P, part, box, cyl, cone, ball, group, bake, rngFrom, matte } = K, { at, cabin, pane, mix } = B, W = film.page.world.inner, PI = Math.PI;

// ---------- camera, and from a pixel of the picture to the ground ----------
const SC = 3, YAW = 0.66, UP = 0.66, FOV = 15, WIDE = 3.12, far = WIDE / 2 / Math.tan(FOV * PI / 360);
const eye = new THREE.PerspectiveCamera(FOV, 1, 1, 200), rootScene = new THREE.Scene(), world = new THREE.Group(); world.scale.setScalar(SC); rootScene.add(world);
eye.position.set(Math.sin(YAW) * Math.cos(UP), Math.sin(UP), Math.cos(YAW) * Math.cos(UP)).multiplyScalar(far * SC); eye.lookAt(0, 0, 0); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
const ray = new THREE.Raycaster();
const G = (px, py, y = 0) => { ray.setFromCamera(new THREE.Vector2(px / 512 - 1, 1 - py / 512), eye); const { origin: a, direction: d } = ray.ray, k = (y * SC - a.y) / d.y; return [(a.x + d.x * k) / SC, y, (a.z + d.z * k) / SC]; };
const put = (m, x, y, ry = 0, s = 1, h = 0) => { const g = new THREE.Group(); g.add(m); g.position.set(...G(x, y)); g.position.y = h; g.rotation.y = ry; g.scale.setScalar(s); world.add(g); m.userData.tick?.(2.2, 0.016); return g; };

const spare = new THREE.Color(), mixed = (a, b, t) => spare.copy(a).lerp(b, t);
// ---------- noise ----------
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 3) * 0.15;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
const line = (x, y, l) => { let d = 1e9; for (let i = 1; i < l.length; i++) d = Math.min(d, seg(x, y, l[i - 1], l[i])); return d; };
const inside = (x, y, q) => { let c = false, d = 1e9; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const a = q[i], b = q[j]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; d = Math.min(d, seg(x, y, a, b)); } return c ? d : -d; }; // > 0 inside

// ---------- the land, in pixels of the picture ----------
const LAND = [[-900, -2000], [1900, -2000], [1900, 500], [1150, 640], [1030, 690], [965, 716], [905, 744], [850, 778], [790, 802], [725, 838], [672, 880], [628, 905], [604, 930], [598, 1000], [590, 1300], [450, 1300], [440, 1000], [420, 935], [385, 905], [320, 882], [262, 862], [225, 822], [180, 788], [120, 762], [60, 730], [-20, 700], [-900, 500]];
const BANK = [[-900, 780], [-20, 838], [50, 842], [105, 828], [160, 830], [215, 850], [300, 884], [392, 925], [418, 965], [432, 1300], [-900, 1300]];
const PATHS = [[[[655, 875], [600, 825], [520, 785], [500, 755], [590, 700], [625, 640], [610, 560], [580, 500]], 30], [[[-60, 505], [60, 478], [160, 448], [235, 410], [300, 372]], 28]];
const SNOW = [[150, 215, 130], [290, 225, 95], [75, 300, 110], [190, 325, 75], [100, 395, 62], [330, 190, 50], [40, 180, 90]];
const col = c => new THREE.Color(c), C = { a: col('#a3b148'), b: col('#bcc45c'), c: col('#8aa23e'), path: col('#d6a662'), path2: col('#bd874a'), snow: col('#f4f6fa'), shade: col('#dfe6f0'), cliff: col('#dcac6c'), cliff2: col('#b98850'), deep: col('#3a9db0'), mid: col('#5bbcc4'), pale: col('#a5e0dd'), foam: col('#f3fbfb') };
const snowAt = (x, y) => { let s = -1e9; for (const [a, b, r] of SNOW) s = Math.max(s, r - Math.hypot(x - a, (y - b) * 1.35)); return s + (fbm(x / 22, y / 15) - 0.5) * 62; };
const landAt = (x, y) => inside(x, y, LAND) + (fbm(x / 34, y / 26) - 0.5) * 15, bankAt = (x, y) => inside(x, y, BANK) + (fbm(x / 30 + 9, y / 26) - 0.5) * 14;
const N = 810, LOW = -0.2, SEA = -0.125, ground = new Float32Array((N + 1) ** 2 * 3), gc = ground.slice(), sea = ground.slice(), sc = ground.slice(), idx = [], c = new THREE.Color();
for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k += 3) {
  const X = -275 + i / N * 1574, Y = -275 + j / N * 1574, [x, , z] = G(X, Y), la = landAt(X, Y), ba = bankAt(X, Y), e = Math.max(la, ba), snowy = ba > la;
  const drop = sm(1, -9, e), rough = (fbm(X / 9, Y / 9) - 0.5), y = LOW * drop + (e > 0 ? (fbm(X / 60, Y / 40) - 0.5) * 0.012 : 0);
  ground.set([x + (drop > 0 && drop < 1 ? rough * 0.03 : 0), y, z], k); sea.set([x, SEA, z], k);
  const n = fbm(X / 48, Y / 30), streak = fbm(X / 9 + Y / 14, Y / 22 - X / 30);
  c.copy(C.a).lerp(C.b, sm(0.42, 0.7, n)).lerp(C.c, sm(0.5, 0.2, n) * 0.6).lerp(C.b, sm(0.55, 0.8, streak) * 0.35);
  let way = -1e9; for (const [l, w] of PATHS) way = Math.max(way, w - line(X, Y, l)); way = Math.max(way, 78 - Math.hypot(X - 738, (Y - 742) * 1.5), 105 - Math.hypot(X - 560, (Y - 480) * 1.5), 112 - Math.hypot(X - 712, (Y - 596) * 1.5)); way += (fbm(X / 16 + 3, Y / 12) - 0.5) * 30;
  c.lerp(mixed(C.path, C.path2, sm(0.5, 0.75, streak) * 0.5), sm(-4, 5, way));
  const s = snowy ? 40 : snowAt(X, Y) - sm(0, 12, way) * 40; c.lerp(mixed(C.snow, C.shade, sm(0.45, 0.75, fbm(X / 30, Y / 18))), sm(-2, 8, s)); 
  if (!snowy) c.lerp(C.path, sm(9, 1, e) * 0.75);
  if (e < 1) c.lerp(mixed(C.cliff, C.cliff2, sm(0.35, 0.65, Math.round(fbm(X / 30, 4) * 14) / 14)), sm(1, -1, e));
  gc.set([c.r, c.g, c.b], k);
  const w = fbm(X / 40 + 2, Y / 17), q = Math.abs(fbm(X / 26 + Y / 60, Y / 12 + 20) - 0.5);
  c.copy(C.deep).lerp(C.mid, sm(0.35, 0.65, w)).lerp(C.pale, sm(0.035, 0.008, q) * 0.55).lerp(C.pale, sm(-46, -14, e) * 0.5).lerp(C.foam, sm(-19, -13, e + (w - 0.5) * 16) * 0.9);
  sc.set([c.r, c.g, c.b], k);
  if (i < N && j < N) { const a = k / 3, b = a + 1, d = a + N + 1; idx.push(a, d, b, b, d, d + 1); }
}

const sheet = (pos, cols, material) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.castShadow = false; world.add(m); return m; };
sheet(ground, gc, matte); sheet(sea, sc, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0 }));

// ---------- snow on things: every facet that looks up turns white ----------
const WHITE = col('#f7f9fc'), ICE = col('#dde8f2');
const facets = (root, f) => { root.updateMatrixWorld(true); root.traverse(m => { const a = m.geometry?.attributes; if (!a?.color) return; for (let i = 0; i < a.position.count; i += 3) { const q = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(a.position, i + j)), mid = q[0].clone().add(q[1]).add(q[2]).divideScalar(3), n = new THREE.Vector3().fromBufferAttribute(a.normal, i); c.fromBufferAttribute(a.color, i); f(c, n, mid, i); for (let j = 0; j < 3; j++) a.color.setXYZ(i + j, c.r, c.g, c.b); } }); return root; };
const snowTree = (level, seed, least = 0.66) => facets(MODELS.Tree(level, seed), (c, n, p, i) => { if (c.g > c.r && n.y > least + (hash(i, seed) - 0.5) * 0.3) c.copy(WHITE).lerp(ICE, hash(seed, i) * 0.7); else if (c.g > c.r) leafy(c, n); });
function zig(r, h, color, y, turn, points, cut = 0.8, up = 0.13) { const g = new THREE.ConeGeometry(r, h, points * 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i); if (p.getY(i) > 0 || Math.hypot(a, b) < r * 0.5) continue; if (Math.round(Math.atan2(a, b) / PI * points + points * 2) % 2) p.setXYZ(i, a * cut, -h / 2 + h * up, b * cut); } return part(g, color, [0, y + h / 2, 0], { rot: [0, turn, 0] }); }
function snowPine(h, r, tiers, seed) { // the game's pine, and a ragged white cap on every tier
  const rng = rngFrom(seed), g = group(), foot = h * 0.16, step = (h - foot) / (tiers + 0.55), turn = rng() * 6; g.add(cyl(r * 0.13, r * 0.2, foot + 0.06, P.woodDark, [0, -0.01, 0], { sides: 6 }));
  for (let i = 0; i < tiers; i++) { const k = i / tiers, tr = r * (1 - k * 0.72), y = foot + step * i, th = i === tiers - 1 ? h - y : step * 1.75, cap = i === tiers - 1 ? 0.74 : 0.66, a = turn + i * 0.45;
    g.add(zig(tr, th, mix('#3d8068', '#5ba583', k), y, a, 6), zig(tr * cap * 1.07, th * cap * 1.02, i % 2 ? '#f7f9fc' : '#eef3f8', y + th * (1 - cap) + 0.004, a + 0.26, 5, 0.66, 0.3)); }
  return bake(g); }

// ---------- made with the kit for this picture ----------
function wheat(rows, each, seed, gap = 0.083) { const r = rngFrom(seed), g = group(), w = rows * gap + 0.05, d = each * gap + 0.04; g.add(box(w, 0.018, d, '#9a6238')); for (let i = 0; i < rows; i++) g.add(K.gable(gap * 0.85, 0.022, d - 0.02, '#855230', [(i - (rows - 1) / 2) * gap, 0.016, 0]));
  for (let i = 0; i < rows; i++) for (let j = 0; j < each; j++) { const x = (i - (rows - 1) / 2) * gap + (r() - 0.5) * 0.014, z = (j - (each - 1) / 2) * gap + (r() - 0.5) * 0.014, h = 0.085 + r() * 0.03, gold = ['#f5ae2a', '#ea9c20', '#fbc045'][Math.floor(r() * 3)], p = group(cyl(0.004, 0.006, h, '#c9a03c', [0, 0, 0], { sides: 4 }));
    for (const s of [-1, 1]) p.add(part(new THREE.ConeGeometry(0.008, 0.06, 3), '#b9a83e', [s * 0.016, 0.04, 0], { rot: [0, 0, -s * 0.6] }));
    for (let k = 0; k < 4; k++) for (let q = 0; q < 3; q++) { const a = q * 2.094 + k * 1.05, rr = 0.0165 * (1 - k * 0.13); p.add(part(new THREE.OctahedronGeometry(0.0185), gold, [Math.sin(a) * rr, h + k * 0.019, Math.cos(a) * rr], { scale: [0.85, 1.35, 0.85] })); }
    p.add(cone(0.009, 0.028, gold, [0, h + 0.072, 0], { sides: 5 })); p.position.set(x, 0.03, z); p.rotation.set((r() - 0.5) * 0.16, r() * 6, (r() - 0.5) * 0.16); g.add(p); } return bake(g); }
function stall() { const g = group(), w = 0.27, d = 0.17; for (const s of [-1, 1]) for (const e of [-1, 1]) g.add(box(0.015, e > 0 ? 0.24 : 0.3, 0.015, P.woodDark, [s * w * 0.47, 0, e * d * 0.47]));
  for (let i = 0; i < 7; i++) g.add(box(w / 7 + 0.004, 0.012, d + 0.1, i % 2 ? '#fbf3e4' : '#e0565c', [(i - 3) * w / 7, 0.275, 0.01], { rot: [0.29, 0, 0] }), box(w / 7, 0.03, 0.01, i % 2 ? '#fbf3e4' : '#e0565c', [(i - 3) * w / 7, 0.212, d / 2 + 0.05]));
  g.add(box(w, 0.09, 0.1, P.wood, [0, 0, 0.03]), box(w + 0.02, 0.016, 0.13, P.woodLight, [0, 0.09, 0.03])); for (let i = 0; i < 9; i++) g.add(ball(0.017, ['#e0523d', '#f0b93c', '#8dbb45', '#f4e4c4'][i % 4], [(i / 8 - 0.5) * w * 0.85, 0.118, 0.01 + (i % 2) * 0.04], { detail: 0 })); return bake(g); }
const board = () => bake(group(box(0.075, 0.085, 0.01, P.woodDark, [0, 0.01, 0], { rot: [-0.25, 0, 0] }), box(0.06, 0.066, 0.01, '#3c4442', [0, 0.02, 0.004], { rot: [-0.25, 0, 0] }), ...[0, 1, 2].map(i => box(0.036 - i * 0.008, 0.005, 0.01, '#e9e6da', [0, 0.034 + i * 0.016, 0.006 - i * 0.004], { rot: [-0.25, 0, 0] })), box(0.07, 0.08, 0.008, P.woodDark, [0, 0, -0.035], { rot: [0.25, 0, 0] })));
function mill() { const g = group(), h = 0.33; g.add(cyl(0.125, 0.14, 0.1, P.stone, [0, 0, 0], { sides: 8 }), cyl(0.132, 0.136, 0.018, P.stoneLight, [0, 0.1, 0], { sides: 8 }), cyl(0.088, 0.118, h - 0.1, '#f7e9cb', [0, 0.1, 0], { sides: 8 }), at([0, h - 0.02, 0], 0, cabin(0.17, 0.06, 0.12, 0.2, '#f7e9cb', '#d1495b', { over: 0.03 })), B.door([0, 0.0, 0.135], 0.07, 0.12, P.wood), pane([0, 0.2, 0.105], 0.045, 0.055));
  const hub = [0, h + 0.03, 0.15]; g.add(part(new THREE.CylinderGeometry(0.014, 0.016, 0.1, 7), P.woodDark, [0, hub[1], 0.11], { rot: [PI / 2, 0, 0] })); for (let k = 0; k < 4; k++) { const b = group(box(0.014, 0.235, 0.012, P.wood), box(0.056, 0.165, 0.005, '#fbf0d6', [0.032, 0.062, 0])); for (let i = 0; i < 5; i++) b.add(box(0.058, 0.007, 0.011, P.woodLight, [0.032, 0.062 + i * 0.039, 0])); b.add(box(0.008, 0.165, 0.011, P.woodLight, [0.06, 0.062, 0])); b.rotation.z = k * PI / 2 + 0.5; b.position.set(...hub); g.add(b); }
  g.add(part(new THREE.CylinderGeometry(0.022, 0.026, 0.03, 8), P.gold, [hub[0], hub[1], hub[2] + 0.008], { rot: [PI / 2, 0, 0] })); return bake(g); }
function pier() { const g = group(), L = 0.42, D = 0.33; for (let i = 0; i < 6; i++) g.add(box(L / 6 - 0.008, 0.022, D + (hash(i, 3) - 0.5) * 0.02, ['#b27a48', '#a56d3e', '#bd8651'][i % 3], [(i - 2.5) * L / 6, 0.02, 0])); for (const s of [-1, 1]) { g.add(box(L, 0.03, 0.022, P.woodDark, [0, -0.01, s * D * 0.36])); for (const e of [-1, 1]) g.add(box(0.05, 0.36, 0.05, '#8f5c33', [e * (L / 2 + 0.005), -0.25, s * (D / 2 + 0.01)]), box(0.056, 0.014, 0.056, '#b98452', [e * (L / 2 + 0.005), 0.11, s * (D / 2 + 0.01)])); } return bake(g); }
function boat() { const hull = k => { const s = new THREE.Shape(); s.moveTo(0, 0.2 * k); s.quadraticCurveTo(0.1 * k, 0.08 * k, 0.075 * k, -0.17 * k); s.lineTo(-0.075 * k, -0.17 * k); s.quadraticCurveTo(-0.1 * k, 0.08 * k, 0, 0.2 * k); return s; }; const ring = (k, t, h, y, color) => { const s = hull(k); s.holes.push(hull(k - t)); const e = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 8 }); e.rotateX(-PI / 2); return part(e, color, [0, y, 0]); }, floor = new THREE.ExtrudeGeometry(hull(0.86), { depth: 0.012, bevelEnabled: false }); floor.rotateX(-PI / 2);
  return bake(group(part(floor, '#9a6236', [0, 0.012, 0]), ring(0.9, 0.14, 0.035, 0, '#7d4b29'), ring(0.98, 0.16, 0.035, 0.032, '#96603a'), ring(1.06, 0.18, 0.016, 0.064, '#c48f58'), box(0.15, 0.012, 0.035, '#c9985f', [0, 0.05, -0.03]), box(0.145, 0.012, 0.035, '#c9985f', [0, 0.05, 0.075]))); }
function dog() { const F = '#e8bd7c', E = '#a8682f'; return bake(group(ball(0.032, F, [0, 0.055, -0.012], { detail: 2, smooth: true, scale: [0.9, 0.9, 1.45] }), ...[-1, 1].flatMap(s => [-1, 1].map(e => cyl(0.01, 0.012, 0.045, F, [s * 0.018, 0, e * 0.027 - 0.01], { sides: 7 }))), ball(0.036, F, [0, 0.106, 0.04], { detail: 2, smooth: true }), ball(0.018, '#fff3d8', [0, 0.098, 0.07], { detail: 2, smooth: true, scale: [1.1, 0.8, 1] }), ball(0.0068, '#2c2126', [0, 0.106, 0.087]),
  ...[-1, 1].flatMap(s => [ball(0.016, E, [s * 0.035, 0.108, 0.034], { detail: 1, smooth: true, scale: [0.55, 1.5, 1] }), ball(0.0052, '#2c2126', [s * 0.014, 0.114, 0.073])]), ball(0.012, E, [0, 0.088, -0.064], { smooth: true, scale: [0.7, 1.8, 0.7], rot: [-0.5, 0, 0] }), ball(0.02, E, [0.012, 0.078, -0.025], { smooth: true, scale: [1, 0.6, 1.1] }), part(new THREE.TorusGeometry(0.023, 0.005, 5, 12), '#d1495b', [0, 0.08, 0.026], { rot: [PI / 2 - 0.6, 0, 0] }))); }
const wheel = () => bake(group(part(new THREE.TorusGeometry(0.075, 0.011, 6, 16), '#8a5733'), ball(0.019, '#6b4326', [0, 0, 0]), ...Array.from({ length: 8 }, (_, i) => { const a = i * PI / 4; return box(0.01, 0.1, 0.01, '#8a5733', [Math.sin(a) * 0.05, Math.cos(a) * 0.05 - 0.05, 0], { rot: [0, 0, -a] }); })));
const fence = n => bake(group(...Array.from({ length: n + 1 }, (_, i) => box(0.02, 0.1, 0.02, '#9a6236', [i * 0.11, 0, 0])), ...[0.035, 0.072].map(y => box(n * 0.11, 0.014, 0.01, '#b57d48', [n * 0.055, y, 0]))));

// ---------- tiles on the roofs: each facet of a roof gets rows of single shingles ----------
const tiled = (root, roofs, wide = 0.1, high = 0.058) => { const m = matte.clone(); m.customProgramCacheKey = () => `tiles ${roofs.length} ${wide} ${high}`; m.onBeforeCompile = q => { q.uniforms.uRoofs = { value: roofs.map(col) };
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot, vSide;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position; vSide = normal;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot, vSide; uniform vec3 uRoofs[${roofs.length}]; float pick( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float is = 0.0; for ( int i = 0; i < ${roofs.length}; i++ ) if ( distance( vColor.rgb, uRoofs[i] ) < 0.03 ) is = 1.0;
        if ( is > 0.5 && vSide.y > 0.3 ) { float along = abs( vSide.x ) > abs( vSide.z ) ? vSpot.z : vSpot.x, row = floor( vSpot.y / ${high.toFixed(3)} ), u = along / ${wide.toFixed(3)} + 0.5 * mod( row, 2.0 ) + 10.0, v = fract( vSpot.y / ${high.toFixed(3)} ), f = fract( u );
          diffuseColor.rgb *= 0.8 + 0.42 * pick( vec2( floor( u ), row ) ); diffuseColor.rgb *= 1.0 - 0.34 * max( smoothstep( 0.07, 0.02, min( f, 1.0 - f ) ), smoothstep( 0.12, 0.03, v ) ); }`); };
  root.traverse(o => { if (o.material === matte) o.material = m; }); return root; };
const shades = root => { const n = {}; root.traverse(m => { const a = m.geometry?.attributes; if (m.material !== matte || !a?.color) return; for (let i = 0; i < a.color.count; i += 3) { const y = a.normal.getY(i); if (y < 0.35 || y > 0.95) continue; const p = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(a.position, i + j)), area = p[1].sub(p[0]).cross(p[2].sub(p[0])).length() / 2, k = '#' + c.fromBufferAttribute(a.color, i).getHexString(); n[k] = (n[k] ?? 0) + area; } }); return Object.entries(n).filter(e => e[1] > 0.03).map(e => e[0]); };
const roofed = root => tiled(root, shades(root));
const leafy = (c, n, g = '#8fb04a') => c.lerp(col(g), 0.55).multiplyScalar(0.85 + 0.25 * n.y);
function sawmill() { const m = MODELS.Sawmill(8, 3); m.userData.tick?.(2.2, 0.016); delete m.userData.tick; m.traverse(q => { if (q.userData.live && Math.abs(q.position.y - 0.98) < 0.01) q.rotation.y = -1.15; }); roofed(m);
  const w = group(), st = [P.stoneLight, P.stone, '#cfc6b8', '#efe6d3']; w.add(box(0.4, 0.32, 0.03, '#f0e6d2', [-0.17, 0.01, 0.0])); for (let j = 0; j < 7; j++) for (const [x0, k] of [[-0.345, 2], [0.02, 2]]) for (let i = 0; i < k; i++) w.add(box(0.05 + hash(i, j) * 0.02, 0.042, 0.036 + hash(j, i) * 0.012, st[Math.floor(hash(i + 3, j + x0) * 4)], [x0 + i * 0.045 - (j % 2) * 0.012, 0.01 + j * 0.045, 0.002])); w.add(B.door([-0.13, 0.01, 0.018], 0.13, 0.24, P.wood)); return group(m, bake(w)); }

// ---------- everything in its place ----------
put(roofed(facets(MODELS.Carpenter(4, 1), (c, n, p) => { if (p.y > 0.3 && c.r > c.b * 3 && c.r > 0.35 && c.g < c.r * 0.43 && c.g > c.r * 0.2) c.copy(col('#bd7650')); else if (p.y < 0.02 && n.y > 0.9) c.copy(col('#dcb780')); })), 366, 640, 0, 0.965); put(sawmill(), 492, 466, 0, 0.95); put(MODELS.Monument(1, 2), 709, 592, 0, 0.58);
put(tiled(facets(MODELS.Well(1, 4), (c, n) => { if (c.r > c.b * 2.4 && n.y > 0.4 && n.y < 0.98) c.copy(col('#c08a4e')); }), ['#c08a4e'], 0.09, 0.06), 733, 728, 0.2, 0.54); put(mill(), 920, 586, 0, 0.94); put(stall(), 172, 172, 0, 1.08); put(board(), 107, 172, 0.1, 1.2);
for (const [x, y, h, r, n, s] of [[262, 158, 0.44, 0.17, 3, 5], [277, 256, 0.62, 0.235, 3, 1], [382, 168, 0.46, 0.19, 3, 2], [498, 168, 0.48, 0.21, 3, 3], [90, 374, 0.52, 0.18, 3, 4], [811, 288, 0.5, 0.18, 3, 6], [915, 286, 0.64, 0.23, 3, 7], [106, 960, 0.5, 0.19, 3, 8], [224, 985, 0.66, 0.25, 3, 9], [366, 992, 0.47, 0.17, 3, 10]]) put(snowPine(h, r, n, s), x, y);
put(snowTree(3, 5), 676, 207, 0.4, 1.04); put(snowTree(5, 8), 700, 376, 1.2, 0.84); put(snowTree(3, 11), 526, 972, 2, 0.92); put(snowTree(1, 3), 82, 616, 0, 0.72, -0.12); put(snowTree(1, 6), 108, 592, 1, 0.6, -0.12);
put(facets(MODELS.Cherry(4, 2), (c, n, p, i) => { if (c.g > c.r * 0.9) c.copy(col('#e08a1c')).lerp(col('#f7b53c'), Math.max(0, n.y) * 0.6 + hash(i, 1) * 0.3); }), 938, 440, 0.8, 0.98);
put(wheat(4, 3, 1), 196, 522, 0); put(wheat(5, 3, 2), 615, 678, 0); put(wheat(5, 4, 3), 806, 552, 0); put(wheat(4, 6, 4), 850, 662, 0);
put(fence(5), 772, 462, 0); put(fence(2), 566, 585, 0); put(scenery.bush(4), 583, 588, 0, 0.5);
put(pier(), 744, 884, 0, 0.98); put(boat(), 898, 826, -0.12, 0.98, SEA - 0.012); put(dog(), 660, 792, 0.2, 1.12);
{ const [x, , z] = G(372, 632), w = wheel(); w.position.set(x + 0.47, 0.105, z - 0.12); w.rotation.set(0, PI / 2, 0); w.rotateX(-0.12); w.scale.setScalar(1.2); world.add(w); }
for (const [x, y, s, k] of [[150, 318, 1, 0.62], [180, 366, 2, 0.5], [122, 398, 5, 0.25], [229, 370, 7, 0.26], [114, 690, 8, 0.2], [149, 695, 9, 0.17], [30, 352, 4, 0.5]]) put(facets(scenery.rock(s), (c, n) => { const l = 0.5 + n.y * 0.16; c.setRGB(l * 0.98, l * 0.95, l * 0.92); c.convertSRGBToLinear(); }), x, y, s, k);
put(bake(group(ball(0.04, '#f7f9fc', [0, 0.02, 0]))), 93, 508);
let gs = 1; for (const [x, y, k] of [[162, 246, 1.1], [80, 216, 0.8], [75, 432, 0.9], [122, 620, 1], [305, 775, 1.1], [193, 720, 0.9], [122, 488, 0.8], [560, 118, 0.9], [802, 140, 0.9], [752, 72, 0.9], [850, 100, 1.1], [858, 184, 0.8], [780, 346, 0.9], [795, 384, 0.7], [830, 410, 1], [515, 705, 0.8], [620, 760, 0.8], [705, 805, 0.8], [625, 862, 0.8], [925, 690, 1], [880, 716, 0.8], [800, 795, 0.7], [455, 812, 0.8], [395, 860, 0.9], [345, 800, 0.7], [160, 842, 0.9], [60, 905, 0.9], [420, 250, 0.8], [880, 330, 0.8], [60, 560, 0.9], [955, 560, 0.7], [300, 70, 0.9], [640, 90, 0.8], [265, 740, 0.7]]) put(facets(scenery.grass(gs++), c => c.lerp(col('#b4c268'), 0.6)), x, y, gs, k * 0.66);
for (const [x, y, s] of [[775, 440, 2], [822, 455, 3], [845, 462, 6], [620, 590, 7], [800, 610, 2], [655, 635, 3], [760, 640, 6]]) put(scenery.flowers(s), x, y, s, 0.42);

// people
const crowd = createCrowd(world, 4), who = [
  { at: [485, 782], yaw: 0.95, hair: HAIRS.bun, hairColor: 0xf5f3ee, dress: CLOTHES.dress, top: 0xd13c3c, bottom: 0x6b3a2a, accent: 0xf2e6d0, hold: T.crate, armL: 0.95, armR: 0.95, spread: -0.1 },
  { at: [560, 778], yaw: 0.25, hair: HAIRS.short, hairColor: 0x6a3f22, dress: CLOTHES.trousers, top: 0x3f8fd0, bottom: 0x4a4038, accent: 0xffffff, armL: 2.95, armR: 0.2, spread: 0.95, turn: -0.2 },
  { at: [620, 553], yaw: 2.6, hair: HAIRS.bun, hairColor: 0xf5f3ee, dress: CLOTHES.dress, top: 0xe2632c, bottom: 0x6b3a2a, accent: 0xb8431f }];
who.forEach((w, i) => { const [x, y, z] = G(...w.at); crowd.draw(i, { ...newBody(), ...w, skin: 0xeab088, x, y, z, scale: 1, size: 1.1 }); }); crowd.show(who.length, 1);

// smoke
const dot = document.createElement('canvas'); dot.width = dot.height = 128; { const g = dot.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.5, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
const puff = new THREE.CanvasTexture(dot), smoke = (x, y, s, a) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, opacity: a, depthTest: false, transparent: true })); m.position.set(...G(x, y, 1)); m.scale.setScalar(s); world.add(m); };
for (const q of [[474, 78, 0.1, 0.9], [486, 66, 0.13, 0.75], [470, 52, 0.15, 0.6], [492, 42, 0.17, 0.45], [326, 306, 0.07, 0.8], [318, 294, 0.1, 0.6], [330, 278, 0.12, 0.4]]) smoke(...q);

// ---------- the game's own light, shadows and last picture ----------
const url = W.posed('summer', () => {
  const { renderer, lamp, takeIn, fill, scene } = W, sun = lamp.clone(); takeIn(sun, 1); sun.position.set(-0.62, 0.95, 0.42).normalize().multiplyScalar(40); sun.target.position.set(0, 0, 0); sun.intensity *= 1.12;
  const sky = fill.clone(); sky.intensity *= 1.3; rootScene.add(sun, sun.target, sky); rootScene.environment = scene.environment; rootScene.environmentIntensity = scene.environmentIntensity; rootScene.background = scene.fog?.color ?? null;
  const ratio = renderer.getPixelRatio(), was = renderer.getSize(new THREE.Vector2()); renderer.setPixelRatio(1); renderer.setSize(size, size, false);
  const full = W.print(rootScene, eye, size, size), R = 1024, icon = Object.assign(document.createElement('canvas'), { width: R, height: R }), plain = Object.assign(document.createElement('canvas'), { width: R, height: R });
  const g = plain.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(full, 0, 0, R, R);

  // the same view with a quarter more on every side: what lies around the visible part of an Android icon
  const broad = eye.clone(); broad.fov = 2 * Math.atan(1.5 * Math.tan(FOV * PI / 360)) * 180 / PI; broad.updateProjectionMatrix();
  const wide = Object.assign(document.createElement('canvas'), { width: 1296, height: 1296 }), wg = wide.getContext('2d'); wg.imageSmoothingQuality = 'high'; wg.drawImage(W.print(rootScene, broad, size, size), 0, 0, 1296, 1296);

  // the white frame: a rounded ring with a soft edge, lit by the same sun
  const rr = (s, a, b, r) => { const k = r * 0.38; s.moveTo(a + r, a); s.lineTo(b - r, a); s.bezierCurveTo(b - k, a, b, a + k, b, a + r); s.lineTo(b, b - r); s.bezierCurveTo(b, b - k, b - k, b, b - r, b); s.lineTo(a + r, b); s.bezierCurveTo(a + k, b, a, b - k, a, b - r); s.lineTo(a, a + r); s.bezierCurveTo(a, a + k, a + k, a, a + r, a); return s; };
  const shape = rr(new THREE.Shape(), -496, 496, 200); shape.holes.push(rr(new THREE.Path(), -473, 473, 150));
  const ring = new THREE.ExtrudeGeometry(shape, { depth: 10, bevelEnabled: true, bevelSize: 16, bevelThickness: 18, bevelSegments: 10, curveSegments: 40 }), fs = new THREE.Scene(), cam = new THREE.OrthographicCamera(-512, 512, 512, -512, 1, 400); cam.position.z = 200;
  const fl = new THREE.DirectionalLight('#ffffff', 2.1); fl.position.set(-0.5, 0.8, 1.2); fs.background = new THREE.Color('#ffffff'); fs.add(new THREE.Mesh(ring, new THREE.MeshStandardMaterial({ color: '#e6e6e4', roughness: 0.55 })), fl, new THREE.HemisphereLight('#ffffff', '#c9ccd2', 1.9));
  const tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(null); renderer.render(fs, cam);
  const i = icon.getContext('2d'); i.imageSmoothingQuality = 'high'; i.drawImage(renderer.domElement, 0, 0, R, R); renderer.toneMapping = tone;
  const hole = rr(new Path2D(), 52, 972, 128);
  i.save(); i.clip(hole); i.drawImage(plain, 0, 0); i.shadowColor = 'rgba(40,40,50,.55)'; i.shadowBlur = 16; i.shadowOffsetX = 3; i.shadowOffsetY = 6; const outer = new Path2D(); outer.rect(-50, -50, 1124, 1124); outer.addPath(hole); i.fillStyle = '#e4e4e3'; i.fill(outer, 'evenodd'); i.restore();
  renderer.setPixelRatio(ratio); renderer.setSize(was.x, was.y, false);
  return { framed: icon.toDataURL('image/png'), plain: plain.toDataURL('image/png'), wide: wide.toDataURL('image/png') };
});
return url;
}
