// The seven islands of the wonders, each of the kind that the game wants for its wonder. They lie in one sea, in a ring south of the town, so the camera can fly from one to the next.
import { writeShape } from '../js/rules/land/shapes.js';
import { LANDING, STORMWATCH, TILES } from '../js/rules/land/storm-map.js';

// On the maps: . sea, _ free land, W the wonder. X, O, S, A stand there from the start: a crater (its four tiles), old walls, a hot spring, ancient trees.
const SIGNS = { T: 'Tree', C: 'Conifer', y: 'Cherry', H: 'House', '=': 'Road', L: 'Landing', f: 'Wildflowers', h: 'Heather', P: 'Pond', Z: 'Plaza', I: 'Inn', M: 'Museum', B: 'Bathhouse', t: 'TeaGarden', G: 'SledgeRun', D: 'DigSite', F: 'Forge', g: 'Glassworks', u: 'InstrumentMaker', o: 'Well', X: 'Crater', O: 'OldWall', S: 'HotSpring', A: 'AncientTree' };
const LEVELS = { T: 4, C: 4, y: 4, H: 6, '=': 2, P: 5, Z: 2, I: 3, M: 3, B: 3, t: 3, G: 3, D: 2, F: 3, g: 3, u: 3, o: 2 };
/** at: where the middle of the wonder lies, in the scene. */
export const ISLANDS = [
  { type: 'BotanicalGarden', size: [3, 3], kind: 'springs', name: 'Lotus Isle', at: [14, 24], map: [
    '...yTy......',
    '..TffHyT....',
    '.yft_=ffHT..',
    '.T==WWW=fy..',
    'L==_WWW=Sff.',
    '.yt=WWW=ffy.',
    '..ff=P=Bft..',
    '...yfff_ff..',
    '.....yffT...',
    '......ff....'] },
  { type: 'Colosseum', size: [4, 4], kind: 'volcano', name: 'Cinder Peak', at: [22, 40], map: [
    '.....TC......',
    '...CTHHT.....',
    '..TH=__=HCT..',
    '.T========_T.',
    '.g=WWWW=_T_C.',
    'L==WWWW=_TT..',
    '.F=WWWW=_T_..',
    '.T=WWWW=XXT..',
    '..======XX...',
    '..._T__f.....',
    '....__.......'] },
  { type: 'Gallery', size: [1, 4], kind: 'ruins', name: 'Marble Bay', at: [14, 57], map: [
    '......hh.....',
    '....OOOhT....',
    '...hf_=f_O...',
    '..M==W=ffO...',
    'L====WZ=hT...',
    '.D_f=W=ff....',
    '..Of=W=fOh...',
    '..Ohf=ffOf...',
    '...Ohff_.....',
    '.....hOO.....',
    '......h......'] },
  { type: 'GreatTreehouse', size: [3, 3], kind: 'forest', name: 'Elderwood', at: [-2, 62], map: [
    '....CCTC.....',
    '..CTACTATC...',
    '.CTCTTCTCAC..',
    '.TA_=u=HTCT..',
    'CTH=WWW=TAC..',
    'L===WWW=_TC..',
    'CT_=WWW=ATC..',
    '.CAf===fTC...',
    '..TTfAfTCT...',
    '...CTfTTA....',
    '....TT.T.....'] },
  { type: 'Cathedral', size: [3, 4], kind: 'plain', name: 'Bluebell Isle', at: [-18, 55], map: [ // a heart
    '...TT...TT...',
    '..yHHT.THHy..',
    '.THy=TfT=yHT.',
    '.H=========H.',
    '.yHf=WWW=fHy.',
    'L====WWW===H.',
    '..yf=WWW=fy..',
    '...f=WWW=f...',
    '....f=Z=f....',
    '.....fff.....',
    '......f......'] },
  { type: 'IcePalace', size: [3, 3], kind: 'snowy', name: 'Frostholm', at: [-24, 38], map: [
    '......HH.....',
    '..__H==_H....',
    '.__H====H__..',
    '..H==WWW=G_..',
    'L====WWW=_...',
    '..H_=WWW=H_..',
    '...__=Z==H__.',
    '....____=__..',
    '......__.....'] },
  { type: 'StormPalace', size: [5, 5], kind: 'storm', name: STORMWATCH, at: [-32, 10], map: [ // always the same island, see storm-map.js
    '....T....TC.....',
    '.TyC_=WWWWW.....',
    'yf____WWWWW..T..',
    '.T____WWWWWHHCT.',
    'Ty____WWWWW=HTyC',
    '.f____WWWWW=yT..',
    '...y_=..=f.fHTC.',
    '....y......fHy..',
    '..........fyTC..',
    'T........yfHT...',
    'CHT....yTffyf...',
    '.THyy.Hyf=HyTT..',
    'yHH==HT==fyTf...',
    '.TyffH====TT....',
    '..TTyfyL=yy.....',
    '...TyT..........'] },
];

/** What an island brings to the save: its record, and all that stands on it. */
function settle({ type, size: [w, h], kind, name, at, map }) {
  const tiles = map.flatMap((row, y) => [...row].flatMap((s, x) => s === '.' ? [] : [{ s, x, y }])), find = s => tiles.filter(t => t.s === s), [first] = find('W'), [port] = find('L'), storm = kind === 'storm';
  const x0 = at[0] + 7 - first.x - (w - 1 >> 1), y0 = at[1] + 7 - first.y - (h - 1 >> 1);
  const stands = tiles.filter(t => /[OSA]/.test(t.s)).concat(find('X').slice(0, 1)).map(t => [t.x, t.y]);
  const record = { kind, name, x: x0, y: y0, shape: writeShape(storm ? TILES : tiles.map(t => [t.x, t.y])), landing: storm ? [...LANDING] : [port.x, port.y], ...(stands.length && { stands }) };
  const settled = tiles.flatMap(({ s, x, y }) => s === '_' || s === 'W' || s === 'X' && (x !== stands[0][0] || y !== stands[0][1]) ? [] : [{ type: SIGNS[s], x: x0 + x, y: y0 + y, level: LEVELS[s] ?? 1, ...(/[TCyfh]/.test(s) && { life: 3 }) }]);
  return { record, figures: [...settled, { type, x: x0 + first.x, y: y0 + first.y, level: 1, paid: 1 }] };
}
/** The kingdom with all seven islands. Stormwatch is won already, and that takes a Great Wedding. */
export function withIslands(town) {
  const all = ISLANDS.map(settle);
  return { ...town, islands: all.map(i => i.record), figures: [...town.figures, ...all.flatMap(i => i.figures)], rivals: null, soldiers: 0, done: [], wish: null, voyages: [], weddingDays: 10,
    storm: { step: 3, taken: false, held: [], saving: false, store: {}, towers: 0, trip: null, attack: null, nextAttack: 0, favour: null, nextFavour: 0, calm: 0, seed: 7 } };
}
