// The first set: the town of the save, grown over the rest of its island, and the way it got there from a handful of houses.
const SIGNS = { T: 'Tree', C: 'Conifer', y: 'Cherry', H: 'House', '=': 'Road', P: 'Pond', K: 'Market', I: 'Inn', o: 'Well', S: 'Sawmill', A: 'Apiary', c: 'Clover', Z: 'Plaza', U: 'Walnut', p: 'Pasture', B: 'Carpenter', '-': 'Road' };
const LEVELS = { T: 4, C: 4, y: 4, '=': 2, P: 6, K: 3, I: 4, o: 3, S: 5, A: 3, Z: 3, U: 4, c: 1, p: 1, B: 4, '-': 3 };
/** New quarters: the tile of the first letter, and the rows. Every one of them lies on free land. */
const QUARTERS = [
  [-2, -2, [
    'TCTyTCTTyTCTTyTCTTC',
    'THHTHHTHHTHHTHHTHHT',
    '===================',
    'HTHyHTH=HIH=HTHyHTH',
    'THPHTHT=TZT=THTHPHT',
    '===================',
    'HyHTHoHTH=HTHoHTHyH']],
  [9, 11, [
    '.IKHKBTT',
    '------TT',
    'Scpcc.TT',
    '.cc.pc.T',
    '.......C']],
];
const chance = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const key = f => f.x + ',' + f.y;

export function city(town) {
  const taken = new Set(town.figures.map(key)), added = [];
  for (const [x0, y0, rows] of QUARTERS) rows.forEach((row, j) => [...row].forEach((s, i) => {
    const f = { x: x0 + i, y: y0 + j };
    if (s === '.' || taken.has(key(f))) return;
    added.push({ type: SIGNS[s], ...f, level: LEVELS[s] ?? 4 + Math.floor(chance(f.x, f.y) * 4), ...(/[TCyUc]/.test(s) && { life: 3 }) });
  }));
  return { ...structuredClone(town), figures: [...structuredClone(town.figures), ...added], soldiers: 0 };
}

/** What stands there at the very beginning, and its level then. */
const FIRST = { '7,7': 1, '8,10': 1, '8,12': 2, '6,10': 1, '7,16': 1, '7,9': 1, '8,9': 1, '6,9': 1, '6,11': 1, '8,11': 1, '7,12': 1, '7,13': 1, '7,14': 1, '7,15': 1, '7,11': 1, '9,9': 1, '5,10': 1, '4,10': 1, '5,11': 1, '4,11': 1 };
/** When each figure comes, 0 to 1, from the middle of the town outwards. Returns at(k): what stands there by then, as [figure, level]. */
export function growth(figures) {
  const far = f => Math.hypot(f.x - 7, f.y - 8), most = Math.max(...figures.map(far));
  const plan = figures.map(f => ({ f, top: f.level, first: FIRST[key(f)], born: FIRST[key(f)] ? -1 : 0.78 * (0.85 * far(f) / most + 0.15 * chance(f.y, f.x)) }));
  return k => plan.filter(p => p.born <= k).map(({ f, top, first, born }) => {
    const age = first ? k : k - born, low = first ?? Math.max(1, Math.ceil(top * 0.3));
    return [f, age > 0.2 ? top : age > 0.1 ? Math.max(low, Math.ceil(top * 0.65)) : low];
  });
}
