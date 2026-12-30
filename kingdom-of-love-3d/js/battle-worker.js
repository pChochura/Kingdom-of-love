// Finds out how likely a battle of Warlord is won, by fighting it many times with other luck. In the background, as a phone needs a while for it.
import { oddsOf } from './battle.js';

const EACH = 10, MOST = 120; // battles between two answers, and in all
let asked = 0;
onmessage = async ({ data: { id, setup } }) => {
  asked = id; let won = 0;
  for (let n = 0; n < MOST; n += EACH) {
    won += Math.round(oddsOf(setup, EACH, 1000 + n) * EACH);
    postMessage({ id, odds: won / (n + EACH), battles: n + EACH });
    await new Promise(r => setTimeout(r)); if (asked !== id) return; // a newer question came in
  }
};
