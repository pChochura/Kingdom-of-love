// What is heard when something happens.
import { AMBIENCE, SOUND, store } from './store.js';
import { createSound } from '../sound/sound.js';

// What news sounds like; one sound is enough for all of it.
const CHEERS = new Set(['granted', 'deed', 'settled', 'cruise', 'defended', 'peace', 'allied', 'joined', 'conquered', 'keepsake', 'journey']), GROANS = new Set(['storm', 'expired', 'threat', 'raided', 'invaded', 'warDeclared']);
export const newsSound = events => ['rank', 'bad', 'good'].find(s => events.some(e => s === 'rank' ? e.kind === 'rank' : (s === 'bad' ? GROANS : CHEERS).has(e.kind)));

/** The sounds, and whether they are on. */
export function addSound(page) {
  const sound = createSound(store.get(SOUND) ?? true, store.get(AMBIENCE) ?? true), play = (name, wait) => sound.play(name, wait);
  const tellSound = () => page.ui.setSound(sound.on, sound.ambient);

  Object.assign(page, { sound, play, tellSound });
}
