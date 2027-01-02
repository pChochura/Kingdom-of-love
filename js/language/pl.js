// Polish: the words in pl/nouns.js, and every sentence by its English words, in a file for each subject. See tx in lang.js for what stands in braces.
import basics from './pl/basics.js';
import buildings from './pl/buildings.js';
import goods from './pl/goods.js';
import kingdom from './pl/kingdom.js';
import visitors from './pl/visitors.js';
import neighbours from './pl/neighbours.js';
import days from './pl/days.js';
import people from './pl/people.js';
import islands from './pl/islands.js';
import storm from './pl/storm.js';
import wonders from './pl/wonders.js';
import daily from './pl/daily.js';
import screen from './pl/screen.js';
import guide from './pl/guide.js';
import saves from './pl/saves.js';
import online from './pl/online.js';

export { NOUNS } from './pl/nouns.js';
export const PARTS = { basics, buildings, goods, kingdom, visitors, neighbours, days, people, islands, storm, wonders, daily, screen, guide, saves, online };
export const TEXTS = Object.assign({}, ...Object.values(PARTS));
