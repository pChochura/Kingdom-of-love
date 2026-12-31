// Joins the rules (rules/game.js), the 3D world and the interface. What the page does with them is in page/; here its parts are put together and started.
import './saves/map.js'; // first of all
import * as shelf from './saves/shelf.js';
import { startOnline } from './online/online.js';
import { visited } from './saves/visit.js';
import { ours } from './trouble.js';
import { town as daily } from './saves/town.js';
import { completeStyles } from './ui/styles.js';
import { addSound } from './page/sound.js';
import { addScene } from './page/scene.js';
import { addPointing } from './page/pointing.js';
import { addCamera } from './page/camera.js';
import { addMap } from './page/map.js';
import { addPlaying } from './page/playing.js';
import { addFigures } from './page/figures.js';
import { addSights } from './page/sights.js';
import { addSync } from './page/sync.js';
import { addBattles } from './page/battles.js';
import { addArrows } from './page/arrows.js';
import { addSigns } from './page/signs.js';
import { addChanges } from './page/changes.js';
import { addLinks } from './page/links.js';
import { addKingdoms } from './page/kingdoms.js';
import { addPictures } from './page/pictures.js';
import { addRest } from './page/rest.js';
import { addHours } from './page/hours.js';
import { addNight } from './page/night.js';
import { addWarmUp } from './page/warm-up.js';
import { addOrders } from './page/orders.js';
import { addInterface } from './page/interface.js';
import { addTitle } from './page/title.js';
import { addSurroundings } from './page/surroundings.js';
import { addFrames } from './page/frames.js';
import { RESUME } from './page/store.js';

const page = {}; // what the parts share: each adds its own to it, and what changes is always read from here
// In this order: at once a part may only use what stands before it. Whatever it does later may use everything.
for (const add of [
  addSound, addScene, addPointing, addCamera, addMap, addPlaying, addFigures, addSights, addSync, addBattles, addArrows, addSigns,
  addChanges, addLinks, addKingdoms, addPictures, addRest, addHours, addNight, addWarmUp, addOrders, addInterface, addTitle,
]) add(page);

const { game, ui } = page; // as they are at the start: another kingdom may take the place of this one later
page.tellSound();
const cameHome = !visited && !daily && game.passTime(Date.now()); // while nobody played
game.batch(() => page.sync(false));
ui.refresh(game);
page.findUrgent();
let resume = false; // back from a change of language: go on where the player was
try { resume = Boolean(sessionStorage.getItem(RESUME)); sessionStorage.removeItem(RESUME); } catch { /* private window */ }
if (!visited && !daily) page.findAlbum();
if (daily) page.save(); else if (cameHome) page.changed(); else if (shelf.read() !== null && page.worthKeeping()) page.save(); // since when the clock was looked at
resume || visited || daily ? page.startPlay() : page.showTitle(page.worthKeeping());
if (daily) { /* nothing else to open */ } else if (!visited) page.openLink(); else if (!page.loaded) visited.card || visited.missing ? ui.showMissing(page.leaveVisit) : ui.showBadLink(page.leaveVisit);
startOnline(game, page.worthKeeping);
addSurroundings(page);
addFrames(page);

let warned = false;
for (const kind of ['error', 'unhandledrejection']) addEventListener(kind, e => {
  if (warned || page.reloading || !ours(e, location.origin)) return;
  warned = true; ui.toast({ kind: 'trouble', text: 'Something went wrong here. If the game behaves strangely, load it again.' });
});
completeStyles().catch(() => {}); // without a connection the page is as old as the rest
