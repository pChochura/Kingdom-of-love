// A shot of the Studio: what is in it, and where its camera is at any second. Knows nothing of the page, so the server and the checks use it too.
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'], WEATHERS = ['fair', 'rain', 'dry', 'wind', 'drought', 'cold', 'flood', 'heat', 'storm'];
/** Width and height of the finished picture. Twice as many of both is the large size. */
export const SHAPES = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080], '4:5': [1080, 1350] };
export const LONGEST = 300; // seconds

/** How the camera leaves a point for the next one: along a curve, along a line, or not at all until the picture cuts to it. */
export const MOVES = ['smooth', 'straight', 'cut'];
/** How fast it does: k, 0 to 1, to how much of the way is done. Where one does not start or stop softly, it has the speed of 'even' there. */
const EASES = { even: k => k, start: k => k * k * (2 - k), stop: k => k * (1 + k - k * k), both: k => k * k * (3 - 2 * k) };
export const PACES = Object.keys(EASES);

const FULL = Math.PI * 2, between = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** The same direction, by the shortest turn from another one. */
const turnTo = (a, from) => a - FULL * Math.round((a - from) / FULL);
/** Where to turn to see a spot: { yaw, pitch }, yaw 0 is to the north. null right at the spot. */
export function towards([x, y, z], [tx, ty, tz]) {
  const dx = tx - x, dy = ty - y, dz = tz - z, flat = Math.hypot(dx, dz);
  return flat < 1e-4 ? null : { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, flat) };
}

const number = (v, lo, hi, or) => typeof v === 'number' && Number.isFinite(v) ? between(v, lo, hi) : or;
const spot = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) ? v.map(n => between(n, -500, 500)) : null;
const oneOf = (v, list) => list.includes(v) ? v : list[0];
/** A shot with everything in it and nothing that is out of range: for files that somebody may have changed by hand. */
export function shotFrom(s) {
  const look = s?.look ?? {}, points = (Array.isArray(s?.points) ? s.points : []).filter(p => spot(p?.at)).map(p => ({
    t: number(p.t, 0, LONGEST, 0), at: spot(p.at), yaw: number(p.yaw, -1e3, 1e3, 0), pitch: number(p.pitch, -1.55, 1.55, 0), roll: number(p.roll, -Math.PI, Math.PI, 0), fov: number(p.fov, 8, 90, 40),
    move: oneOf(p.move, MOVES), pace: oneOf(p.pace, PACES),
  })).sort((a, b) => a.t - b.t);
  const first = points[0]?.t ?? 0; for (const p of points) p.t -= first;
  return {
    name: typeof s?.name === 'string' && s.name.trim() ? s.name.trim().slice(0, 60) : 'New shot',
    shape: oneOf(s?.shape, Object.keys(SHAPES)), rate: s?.rate === 30 ? 30 : 60, large: s?.large === true,
    look: { season: SEASONS.includes(look.season) ? look.season : 'summer', weather: oneOf(look.weather, WEATHERS), severity: Math.round(number(look.severity, 1, 3, 2)), hour: number(look.hour, 0, 24, 11), mist: number(look.mist, 0, 1, 0), clouds: look.clouds !== false },
    aim: spot(s?.aim), points,
  };
}
export const secondsOf = shot => shot.points.at(-1)?.t ?? 0;
/** The name of the file of a shot. */
export const fileOf = name => name.normalize('NFKD').replace(/[^\w -]+/g, '').trim().replace(/[\s_]+/g, '-').toLowerCase().slice(0, 60) || 'shot';

/** Where the camera is at second t: { at, yaw, pitch, roll, fov }. null as long as the shot has no points. */
export function poseAt({ points, aim }, t) {
  if (!points.length) return null;
  const facing = (at, p) => aim && towards(at, aim) || p;
  let yaw = 0; const all = points.map((p, i) => { const f = facing(p.at, p); yaw = i ? turnTo(f.yaw, yaw) : f.yaw; return [...p.at, yaw, f.pitch, p.roll, p.fov]; });
  const pose = ([x, y, z, yaw, pitch, roll, fov]) => { const at = [x, y, z], f = facing(at, { yaw, pitch }); return { at, yaw: f.yaw, pitch: f.pitch, roll, fov }; };
  if (t >= secondsOf({ points })) return pose(all.at(-1));
  let i = 0; while (i < points.length - 2 && t >= points[i + 1].t) i++;
  const { move, pace, t: from } = points[i], length = points[i + 1].t - from;
  if (move === 'cut' || t <= from) return pose(all[i]);
  const s = EASES[pace]((t - from) / length);
  if (move === 'straight') return pose(all[i].map((v, k) => v + (all[i + 1][k] - v) * s));
  // A curve through all points that are joined by one, without a jerk: at each, the speed lies between those of its two sides, and the shorter side counts more.
  const long = j => points[j + 1].t - points[j].t, rise = (j, k) => (all[j + 1][k] - all[j][k]) / long(j), curved = j => points[j]?.move === 'smooth' && j < points.length - 1;
  const slope = (j, k) => curved(j - 1) && curved(j) ? (rise(j - 1, k) * long(j) + rise(j, k) * long(j - 1)) / (long(j - 1) + long(j)) : rise(curved(j) ? j : j - 1, k);
  return pose(all[i].map((v, k) => (2 * s ** 3 - 3 * s * s + 1) * v + (s ** 3 - 2 * s * s + s) * length * slope(i, k) + (3 * s * s - 2 * s ** 3) * all[i + 1][k] + (s ** 3 - s * s) * length * slope(i + 1, k)));
}

/** What the light is at an hour of the clock, as film.light() takes it: the day lasts from 6 to 20. */
export const lightAt = hour => hour >= 6 && hour <= 20 ? [(hour - 6) / 14, null] : [1, 0.2 + 0.65 * ((hour + 4) % 24) / 10];
