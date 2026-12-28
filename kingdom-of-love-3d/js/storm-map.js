// The outline of Stormwatch, the island of the Storm Queen: the same in every kingdom, so that everybody knows it by its coast. Only facts about the land, no rules.
// No empty row or column at the edge: outlines are kept without them, and every place here counts from the corner.
// 1, 2, 3: the part a tile belongs to, in the order they are won. F: the harbour fort, W: the wall, C: the castle, L: where ships land.
const MAP = [
  '....3....33.....',
  '.3333333333.....',
  '33CCCC33333..2..',
  '.3CCCC333332222.',
  '33CCCC3333322222',
  '.3CCCC33333222..',
  '...333..33.2222.',
  '....3......222..',
  '..........2222..',
  '1........W222...',
  '111....1W2222...',
  '.1111.11W22222..',
  '1111111FFW222...',
  '.111111FFW22....',
  '..11111L1W2.....',
  '...111..........',
];
const each = test => MAP.flatMap((row, y) => [...row].flatMap((c, x) => test(c) ? [[x, y]] : []));

export const STORMWATCH = 'Stormwatch';
/** Its tiles, counted from the corner of the box around it. */
export const TILES = each(c => c !== '.');
export const LANDING = each(c => c === 'L')[0];
/** The steps to win it, each with the part of the island it brings. */
export const PARTS = 3;
const partOf = new Map(MAP.flatMap((row, y) => [...row].flatMap((c, x) => c === '.' ? [] : [[`${x},${y}`, c === 'C' ? 3 : c === 'W' ? 2 : c === 'F' || c === 'L' ? 1 : Number(c)]])));
/** Which part a tile belongs to: 1, 2 or 3, and 0 for the sea. */
export const partAt = (x, y) => partOf.get(`${x},${y}`) ?? 0;
export const FORT = each(c => c === 'F'), WALL = each(c => c === 'W'), CASTLE = each(c => c === 'C');
const castle = new Set(CASTLE.map(String));
/** The castle stays when the island is won, and nothing can be built in its place. */
export const isCastle = (x, y) => castle.has(`${x},${y}`);
/** What was left of the people who lived here before the Storm Queen came: it goes where something is built. */
export const REMAINS = [...[[12, 2], [12, 3], [13, 3], [12, 4], [13, 4], [13, 5]].map(([x, y]) => ({ kind: 'field', x, y })), ...[[12, 7], [11, 9], [12, 11], [11, 12]].map(([x, y]) => ({ kind: 'ruin', x, y }))];
/** Where the army camps during the siege, two tiles by two. */
export const CAMP = [7, 3];
