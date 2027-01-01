// Everything on top of the 3D world: HUD, build menu, figure menu, dialogs, the note of the morning. Plain DOM, no game logic.
// The parts are in board/, map/, news/ and pages/. Here they are put together, and what the game may ask of them is listed at the end.
import { town } from '../saves/town.js';
import { visited } from '../saves/visit.js';
import { addBars } from './board/bars.js';
import { addBoard } from './board/board.js';
import { addDialogs } from './dialogs.js';
import { h } from './dom.js';
import { addBuild } from './map/build.js';
import { addFigureMenu } from './map/figure-menu.js';
import { addNames } from './map/names.js';
import { addPlacing } from './map/placing.js';
import { addNews } from './news/report.js';
import { addToasts } from './news/toasts.js';
import { addArmy } from './pages/army.js';
import { addDays } from './pages/days.js';
import { addFigures } from './pages/figures.js';
import { addKingdom } from './pages/kingdom.js';
import { addSettings } from './pages/menu.js';
import { addNeighbours } from './pages/neighbours.js';
import { addSea } from './pages/sea.js';
import { addTitle } from './pages/title.js';
import { addPanels } from './panels.js';
import { addPieces } from './pieces.js';

/**
 * given: what the page brings along: pictures, and what to do when the player asks for something (on...), see page/orders.js. What is left out is not offered, as on a visit.
 * landHere(): the island of the open sea in view, or null: prices there count for themselves.
 */
export function createUI(given) {
  const ui = { thumbnails: new Map(), landHere: () => null, ...given }; // what the parts of the interface share: each adds its own to it, and what changes is always read from here
  const loading = document.getElementById('loading');
  if (loading) { document.querySelector('meta[name=theme-color]').content = '#d99a4e'; loading.removeAttribute('id'); loading.addEventListener('animationend', e => { if (e.target === loading) loading.remove(); }); loading.classList.add('done'); }
  const root = h('div', { id: 'ui' });
  document.body.append(root);

  ui.lastGame = null;
  const compact = matchMedia('(max-width: 899px), (max-height: 480px)');

  /** The number of a day as the player counts: a town of the day begins with 1, whatever its calendar says. */
  const dayNo = day => town && ui.lastGame ? day - ui.lastGame.first + 1 : day;
  Object.assign(ui, { root, compact, dayNo });
  addPieces(ui);
  addDialogs(ui);
  addPanels(ui);
  addBoard(ui);
  addBars(ui);
  addFigures(ui);
  addKingdom(ui);
  addArmy(ui);
  addSea(ui);
  addNeighbours(ui);
  addDays(ui);
  addSettings(ui);
  addTitle(ui);
  addBuild(ui);
  addPlacing(ui);
  addFigureMenu(ui);
  addNews(ui);
  addToasts(ui);
  addNames(ui);
  const { dialogs, isModal, afterBack, watch, daily, leaveWords, pops, setBusy, refresh, updateQuick, mega, showInfo, toggleSaving, showChoice, showDestroy,
    showAdvice, guide, fair, old, folk, showKingdom, showGoals, showArmy, showSea, showRivals, showVisitor, setSound, setSaver, setPops, setBattles,
    showTrouble, showMove, askBring, showBadLink, showNotKept, rest, battle, showTitle, hideTitle, showFinale, showEnd, openBuild, closeBuild, showPlacing,
    setPlacing, movePlacing, hidePlacing, showAgain, showFigureMenu, tellUpgrade, moveFigureMenu, hideFigureMenu, clearJournal, showReport, foldNote,
    showJournal, toast, closeToast, setLabels, setNames, nameAt, setHere, showIsland, setMap } = ui;

  // Open dialogs handle Escape themselves, except panels, which go back a page; below them the newest panel goes first.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
    if (ui.panel && [...dialogs].at(-1) === ui.panel.dialog) { e.preventDefault(); if (!e.repeat) ui.panel.back(); return; } // held down it would go through all pages at once
    if (isModal()) return;
    if (ui.placing?.state.drawing) return; // Escape gives up the row first
    if (ui.placing) { e.preventDefault(); ui.placing.back(); } else if (ui.menu) { e.preventDefault(); ui.menu.dismiss(); } else ui.showing ? closeToast() : foldNote(true);
  });

  return { ...rest, ...battle, pops, setPops, setBattles, showPerson: folk.showPerson, askStage: mega.askStage, updatePrices: () => { if (ui.lastGame && !visited) { updateQuick(ui.lastGame); ui.placing?.draw(); } }, showStory: guide.showStory, showTown: daily.showAbout, showTownEnd: daily.showEnd, showOld: old.showOld, showMove, showTrouble, clearJournal, afterBack, askBring, showBadLink, showMissing: then => fair.showMissing(then, leaveWords), showNotKept, refresh, setBusy, setSound, setSaver, showTitle, hideTitle, openBuild, closeBuild, showPlacing, setPlacing, movePlacing, hidePlacing, showAgain, showChoice, showAdvice, tellUpgrade, showFigureMenu, moveFigureMenu, hideFigureMenu, showInfo, toggleSaving, showDestroy,
    showKingdom, showGoals, showArmy, showSea, showRivals, showVisitor, showJournal, showReport, setLabels, setNames, nameAt, setHere, showIsland, setMap, toast, showEnd, showFinale, isModal, sheet: () => compact.matches, setArrows: watch.setArrows, coversWorld: () => !!ui.build };
}
