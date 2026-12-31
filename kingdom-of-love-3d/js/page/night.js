// From one day to the next, and what to do when that goes wrong.
import * as shelf from '../saves/shelf.js';
import { tx } from '../language/lang.js';
import { reducedMotion, wait } from './device.js';
import { openTown } from '../rules/daily/rescue.js';
import { Game } from '../rules/game.js';
import { morningMist } from '../rules/weather.js';
import { town as daily } from '../saves/town.js';
import { linkFor } from '../saves/transfer.js';
import { visited } from '../saves/visit.js';
import { byWeight } from '../world/battle/battles.js';

/** The night. */
export function addNight(page) {
  const { play, world, save, again, syncGround, sync, swapGame, battles, watchBattle, changed, postcard, pace, keepPace, passTime } = page;

  /** What went wrong, and what the player can do. stuck: it cannot go on without loading the page again. */
  function trouble(text, { stuck = false } = {}) {
    page.ui.showTrouble({ text, stuck, link: visited || daily ? null : () => linkFor(page.game), onReload: () => again(page.playing) });
  }
  async function nextDay() {
    if (page.busy || page.game.over || page.game.finished) return;
    if (!visited && !daily && shelf.overtaken()) return again(page.playing);
    page.busy = true;
    const evening = JSON.stringify(page.game);
    let report = null;
    try {
      page.tools.stop(); page.ui.closeBuild();
      page.ui.setBusy(true);
      await passNight(news => { report = news; });
    } catch (error) {
      console.error(error);
      if (!page.reloading) battles.drop();
      if (!report) { // the rules stopped halfway: back to the evening, which is also what is saved
        const save = JSON.parse(evening);
        try { swapGame(daily ? openTown(daily, save) : new Game(save)); } catch (e) { console.error(e); return trouble('The game can no longer draw your kingdom.', { stuck: true }); } // what is saved is still the evening
        trouble('The night went wrong, so it is evening again. Nothing is lost.');
      } // else the day has come and only the way to it was not shown
    } finally {
      if (!page.reloading) { page.busy = false; page.ui.setBusy(false); }
    }
    if (!report || page.reloading) return;
    if (!daily) pace.next(page.game.day), keepPace(); else pace.next(null);
    changed({ report });
    passTime();
  }
  /** Dusk, the rules, and the morning. slept(report) is called as soon as the rules are done: from then on it is the next day. */
  async function passNight(slept) {
    page.light = null;
    const picture = !daily && page.game.yearDay === page.game.yearDays && postcard(); // the last evening of the year
    play('night');
    const night = world.playNight(); world.readyLand(page.game.works);
    await wait(reducedMotion ? 0 : 1300); // the kingdom changes while it is dark
    const { report } = page.game.nextDay(), [first, ...others] = visited || daily ? [] : byWeight(page.game.rivals.takeBattles()); let scene = first && page.battlesShown && !reducedMotion && !document.hidden;
    report.picture = picture;
    slept(report);
    world.setMist(morningMist(page.game.climateSeed, page.game.day, page.game.season.id, page.game.weather.id, page.game.weatherOn(page.game.day - 1).id));
    if (scene) battles.hold(first.hit);
    await wait(20); // new rules, new land and new models in separate frames
    for (let i = 0; i < 40 && !world.landReady; i++) await wait(16); // on a slow device
    syncGround(true); await wait(20);
    page.game.batch(sync);
    if (scene) try { battles.prepare(first); } catch (e) { console.warn('No scene of the battle.', e); scene = false; battles.drop(); sync(); } // the day goes on without it
    await wait(20);
    const rises = world.raiseLand(), risen = wait(rises * 1000); // new land climbs out of the sea as it gets light
    if (rises) play('rise');
    await night; if (scene) await risen;
    if (scene) { if (!save()) return; await battles.run(); } // a page closed meanwhile has had its battle
    for (const facts of scene ? others : []) { const line = report.lines.find(l => l.kind === 'battle' && l.army === facts.army); if (line) line.watch = () => watchBattle(facts); }
    if (first && page.battlesShown && reducedMotion) try { report.scene = { src: battles.still(first).toDataURL('image/jpeg', 0.8), text: tx`Battle: ${first.land}` }; } catch { /* the news tells it all the same */ }
  }

  Object.assign(page, { trouble, nextDay });
}
