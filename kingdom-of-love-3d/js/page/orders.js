// What the player can ask for in the interface.
import { setLanguage } from '../language/lang.js';
import { AMBIENCE, BATTLES, GUIDED, POPS, SAVER, SOUND, store } from './store.js';
import { LANDS } from '../rules/game.js';
import { dropTown } from '../saves/town.js';
import { linkFor } from '../saves/transfer.js';
import { photoOf } from '../ui/pages/share.js';

/** The orders of the player. */
export function addOrders(page) {
  const { sound, play, tellSound, world, people, flyTo, toggleMap, save, again, isKept, kingdoms, showOnMap, findUrgent, landHere, hangSigns, changed,
    takeStampGift, act, visitTown, bring, visitFair, openOnline, leaveVisit, startNew, openKingdom, largeView, toShow, viewOf, islandView, exampleView, rest, wake,
    passTime, nextDay, thumbnails } = page;

  const orders = {
    thumbnails, viewOf, islandView, exampleView,
    onNextDay: nextDay,
    onBuild: () => { if (!page.busy) { world.liftMist(); page.tools.openBuild(); } },
    onQuick: type => { if (!page.busy) page.tools.startPlacing(type); },
    onUndo: () => { if (!page.busy) page.tools.undo(); },
    onHome: () => flyTo(0, 0), onMap: toggleMap,
    onFly: figures => showOnMap([figures].flat()), onSelect: f => page.tools.select(f),
    onUpgrade: f => { if (!page.busy) page.tools.upgrade(f); },
    onSave: what => { page.game.saveFor(what); play('select'); page.ui.refresh(page.game); findUrgent(); save(); },
    onFollow: type => { page.game.followWonder(type); play('select'); page.ui.refresh(page.game); save(); },
    onGoal: () => { const { saving, goal } = page.game; if (page.busy || !saving) return; if (saving.figure) return page.tools.visit(saving.figure); const land = LANDS.find(l => l.name === goal.land); if (land) orders.onVisit(land); page.tools.startPlacing(saving.type); },
    onAdvice: ({ kind, type, figure, x, y }) => { if (page.busy) return; kind === 'build' ? page.tools.startPlacing(type, { x, y }) : page.tools.visit(figure); },
    onReplant: on => { page.game.setReplant(on); play('select'); page.ui.refresh(page.game); findUrgent(); save(); },
    onToggleSound: () => { sound.on = !sound.on; store.set(SOUND, sound.on); tellSound(); play('select'); },
    onToggleAmbience: () => { const on = !sound.ambient; if (on) sound.on = true; sound.ambient = on; store.set(AMBIENCE, on); store.set(SOUND, sound.on); tellSound(); play('select'); },
    onLink: () => linkFor(page.game), onShare: toShow, onPhoto: () => largeView(photoOf), onVisitFair: visitFair, onOpenOnline: openOnline, onBring: bring, isKept,
    onTogglePops: () => { const all = ['all', 'problems', 'off']; page.popsShown = all[(all.indexOf(page.popsShown) + 1) % 3]; store.set(POPS, page.popsShown); page.ui.setPops(page.popsShown); hangSigns(); play('select'); },
    onToggleBattles: () => { page.battlesShown = !page.battlesShown; store.set(BATTLES, page.battlesShown); page.ui.setBattles(page.battlesShown); play('select'); },
    onToggleSaver: () => { page.setSaver(!page.saver); store.set(SAVER, page.saver); play('select'); },
    onLanguage: id => {
      if (page.busy) return;
      setLanguage(id);
      again(page.playing); // every word is made anew; the kingdom is saved after each change
    },
    onSail: (kind, land) => { if (page.busy || !page.game.sail(kind, land)) return play('error'); play('sail'); passTime(); changed(); },
    landHere, onBuyIsland: name => act(page.game.buyIsland(name)), onMakeLand: () => page.tools.startFilling(),
    onStorm: (what, ...args) => { const { storm } = page.game, how = { send: 'send', recall: 'recall', tower: 'buildTower', answer: 'answer' }[what]; if (what === 'save') { storm.setSaving(...args); play('select'); return changed(); } act(how && storm[how](...args)); },
    onClock: (land, season) => act(page.game.setClock(land, season)),
    onRepeat: (voyage, again) => { page.game.setRepeat(voyage, again); play('select'); save(); },
    onChores: list => { page.game.setChorePriority(list); people.sync(page.game, kingdoms()); page.ui.refresh(page.game); findUrgent(); save(); },
    onRoyal: id => act(page.game.chooseRoyal(id)),
    onProject: () => act(page.game.payRoyalProject()),
    onBorrow: sum => act(page.game.borrow(sum)), onPayOff: () => act(page.game.payOff()),
    onRetire: (difficulty, start, old) => startNew({ difficulty, start, old, retired: true }),
    onVisitorAnswer: id => act(page.game.answerVisitor(id)),
    onStage: f => act(page.game.beginStage(f)), onGames: () => act(page.game.holdGames()),
    onBall: () => act(page.game.holdBall()),
    onFestival: () => act(page.game.holdFestival()),
    onTrain: n => act(page.game.train(n)),
    onDismiss: n => act(page.game.dismiss(n)),
    onRival: (action, id, ...args) => {
      if (!['acceptDeal', 'gift', 'feast', 'ally', 'makePeace', 'declareWar', 'attack'].includes(action)) return false;
      const answer = page.game.rivals[action](id, ...args);
      act(answer);
      return answer;
    },
    onVisit: land => { const at = world.centreOf(land); if (at) flyTo(at.x, at.z); },
    onMenu: () => { if (!page.busy) { page.left = Date.now(); page.showTitle(true); } },
    onTown: visitTown, onStampGift: takeStampGift, onTownAgain: () => { if (page.busy) return; dropTown(); again(true); }, onLeave: leaveVisit,
    onRest: rest, onWake: wake, onOpen: openKingdom,
    onGuide: (what, id) => {
      if (what === 'told') page.game.tell(id); else { page.game.showAround(what === 'on'); if (!page.game.taught) store.set(GUIDED, true); play('select'); page.ui.refresh(page.game); }
      save();
    },
  };

  Object.assign(page, { orders });
}
