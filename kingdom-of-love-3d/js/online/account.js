// The page of the account, which nobody needs for playing or sharing: signing in, the kingdoms saved online, and leaving again. How saving works is in online.js.
import { h, button, setText } from '../ui/dom.js';
import { tx, tr, language } from '../language/lang.js';
import { keeps } from '../saves/shelf.js';
import { typed, factsLine } from '../ui/pages/share.js';
import { once } from './fair.js';
import { ask, asDevice, asPlayer, cardsFrom, deviceKey, session, sessionEnded, setSession } from './remote.js';
import { canSignIn, signInButtons, readyForAppleCode, forgetProviders, Cancelled } from './signin.js';
import * as online from './online.js';

const NAMES = { google: 'Google', apple: 'Apple' };
/** How the kingdom being played stands online, in a few words. */
export function stateWords({ kind, day } = online.stateNow()) {
  return { out: 'Not signed in', ended: 'Signed out. Sign in again.', gone: 'Removed online, still on this device', mine: 'Only on this device', twin: 'Played on two devices: both are kept', newer: tx`Another device is on day ${day}`,
    refused: 'This kingdom is only on this device', away: 'The server is away. Saved on this device.', full: 'No room online. Saved on this device.', saved: tx`Saved online, day ${day}`, none: 'Not saved online yet' }[kind];
}
const says = e => ({ away: 'The server cannot be reached now. Try again later.', bad_token: 'Signing in did not work. Try again.', provider_away: 'Google or Apple cannot be reached now. Try again later.', not_set_up: 'Signing in is not possible here yet.',
  unkept: 'This browser keeps nothing, so nobody can stay signed in here.', conflict: 'Another device just played on, so nothing was removed. Look again.', not_found: 'This kingdom is no longer online.' })[e?.code ?? e] ?? (e?.code === 'too_many' || e === 'too_many' ? 'That was a lot at once. Try again later.' : e?.code === 'no_session' ? 'You are signed out. Sign in again first.' : 'The server cannot be reached now. Try again later.');

/** openDialog: from ui.js. onOpen(entry): takes a kingdom from online, { save, journal, name, id, version, day }, and goes on with it; behind: its older state on this device. onShelf(id): opens one from the shelf. */
export function createAccount({ openDialog, onOpen, onShelf }) {
  const shown = () => canSignIn || Boolean(session());
  const calls = () => shown() && ['newer', 'twin', 'gone', 'ended'].includes(online.stateNow().kind);
  /** The line in the menu that always says how things stand. */
  const words = h('span', { class: 'line-state' }), tell = () => setText(words, stateWords());
  online.onOnline(tell);
  const state = () => { tell(); return words; };

  const show = () => session() ? showAccount() : showSignIn();

  function showSignIn() {
    const box = h('div', { class: 'sign-in' }), said = h('p', { class: 'hint', role: 'status' }, 'One moment…');
    let buttons;
    const again = button('btn-small btn-wood', 'Try again', () => { again.hidden = true; setText(said, 'One moment…'); buttons.again(); }, null, { hidden: true });
    const dialog = openDialog({ title: 'Online kingdoms', cls: 'dialog-account', onDismiss: () => buttons?.end(), body: h('div', { class: 'dialog-body' },
      sessionEnded() && h('p', { class: 'reason' }, 'You are signed out here. Your kingdoms are still on this device.'),
      h('p', { class: 'describe' }, 'Sign in, and your kingdoms are also saved online: quietly while you play, and open on every device.'),
      h('p', { class: 'hint' }, 'You need no account to play or to share. The game asks for no name and no e-mail address.'), box, said, h('div', { class: 'link-buttons' }, again)) });
    if (!keeps()) return setText(said, says('unkept'));
    buttons = signInButtons(box, {
      onBusy: on => { box.inert = on; if (on) setText(said, 'Signing in…'); },
      onFail: (code, stuck) => { setText(said, says(code)); again.hidden = !stuck; },
      onDone: async () => {
        dialog.shut();
        online.begun().catch(() => online.ended()); // it is tried again with the next start
        showWelcome(await deviceShares());
      },
    });
    new MutationObserver((_, eyes) => { if (box.childElementCount) { setText(said, ''); eyes.disconnect(); } }).observe(box, { childList: true });
  }
  /** How many kingdoms at the fair still belong to this device and not to the account. */
  async function deviceShares() { if (!deviceKey()) return 0; try { return cardsFrom((await ask('GET', '/v1/fair/mine', { as: asDevice() })).kingdoms).length; } catch { return 0; } }
  const claim = async () => { const { moved } = await ask('POST', '/v1/account/claim', { as: asPlayer(), body: { device: deviceKey() } }); return moved; };
  function claimBox(n, after) {
    const said = h('span', {}, n === 1 ? 'One kingdom at the World Fair belongs to this device.' : tx`${n} kingdoms at the World Fair belong to this device.`);
    const move = button('btn-small btn-wood', 'Move to my account', null);
    move.addEventListener('click', once(move, async () => { try { await claim(); move.remove(); setText(said, 'Done. You can now change them wherever you are signed in.'); after?.(); } catch (e) { setText(said, says(e)); } }));
    return h('div', { class: 'claim', role: 'status' }, said, move);
  }
  const showWelcome = shares => openDialog({ title: 'You are signed in', cls: 'dialog-account', body: h('div', { class: 'dialog-body' },
    h('p', { class: 'describe' }, 'From now on the kingdoms on this device are saved online while you play. You do not have to do anything.'), shares > 0 && claimBox(shares)),
    actions: [{ label: 'Online kingdoms', cls: 'btn-plain', run: showAccount }, { label: 'Keep playing', cls: 'btn-rose', icon: 'love', focus: true }] });

  const when = at => new Date(at).toLocaleString(language, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  function showAccount() {
    const news = h('div', { class: 'account-news' }), list = h('ul', { class: 'kingdoms online-list' }), said = h('p', { class: 'hint', role: 'status' }), shares = h('div');
    const small = (label, run, cls = 'btn-plain') => button(`btn-small ${cls}`, label, run);
    const dialog = openDialog({ title: 'Online kingdoms', cls: 'dialog-shelf dialog-account', body: h('div', { class: 'dialog-body' }, h('p', { class: 'hint' }, tx`Signed in with ${NAMES[session().provider]}`), news, list, said, shares,
      h('details', { class: 'fold' }, h('summary', {}, 'Leave the account'), h('div', { class: 'account-leave' }, small('Sign out', () => signOut(false)), small('Sign out on all devices', () => askEverywhere()), small('Delete the account', askDelete)))) });
    const failed = e => { if (!session()) { dialog.shut(); return showSignIn(); } setText(said, says(e)); };
    const open = async e => {
      setText(said, 'Fetching the kingdom…');
      try {
        if (e.here && !e.playing && !e.behind) { setText(said, ''); return onShelf(e.here, () => dialog.shut()); }
        if (e.here) await online.compare(e.here);
        const k = await online.fetchOnline(e.id);
        setText(said, '');
        if (!await onOpen(k, e.here)) setText(said, 'This kingdom cannot be read here. It stays online. A newer version of the game may help.');
      } catch (error) { failed(error); }
    };
    const askRemove = e => openDialog({ title: 'Remove it online?', cls: 'dialog-destroy', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, typed(e.name || tr('A kingdom')), ', ', factsLine(e)),
      h('p', { class: 'reason' }, e.here ? 'It stays on this device, but is no longer saved online.' : 'It is not on this device, so it will be gone for good.')),
      actions: [{ label: 'Keep it', cls: 'btn-plain', focus: true }, { label: 'Remove', cls: 'btn-rose', icon: 'destroy', run: async () => { try { await online.removeOnline(e); await draw(); } catch (error) { failed(error); if (error.code === 'conflict') draw(true); } } }] });
    const row = e => h('li', { class: 'kingdom' }, h('div', { class: 'kingdom-words' }, h('b', {}, typed(e.name || tr('A kingdom')), e.playing ? h('span', { class: 'badge' }, 'Playing now') : e.here && h('span', { class: 'badge' }, 'On this device'), e.retired && h('span', { class: 'badge' }, 'Retired')),
      h('p', {}, factsLine(e)), h('p', { class: 'hint' }, tx`Saved ${when(e.at)}`), e.behind && h('p', { class: 'why' }, 'Another device went on with it.')),
      h('div', { class: 'kingdom-do' }, (!e.playing || e.behind) && small(e.behind ? tx`Go on with day ${e.day}` : 'Open', () => open(e), 'btn-rose'), small('Remove', () => askRemove(e))));
    function drawNews() {
      const { kind } = online.stateNow(), box = (text, ...buttons) => h('div', { class: 'claim' }, h('span', {}, text), ...buttons);
      news.replaceChildren(...{
        twin: [box('Two devices played on with the same kingdom. Both are kept here. Open the one you want, and remove the other or keep both.', small('Keep both', async () => { await online.keepBoth(); drawNews(); }))],
        newer: [box('Another device went on with this kingdom. If you play on here as well, both are kept.')],
        gone: [box('This kingdom was removed on another device. It is still here.', small('Save it online again', saveAgain, 'btn-wood'))],
        mine: [box('The kingdom you are playing is only on this device.', small('Save it online again', saveAgain, 'btn-wood'))],
        full: [box('There is room for 30 kingdoms online. Remove one, and saving goes on.')], refused: [box('The server cannot keep the kingdom you are playing. It is safe on this device.')],
      }[kind] ?? []);
    }
    const saveAgain = async () => { try { await online.saveAgain(); await draw(); } catch (e) { failed(e); } };
    async function draw(quiet) {
      if (!quiet) setText(said, 'One moment…');
      try {
        const all = await online.onlineList();
        list.replaceChildren(...all.map(row)); drawNews();
        if (!quiet) setText(said, all.length ? '' : 'Nothing is saved online yet. The first time takes a moment.');
      } catch (e) { failed(e); }
    }
    draw();
    deviceShares().then(n => { if (n > 0 && shares.isConnected) shares.replaceChildren(claimBox(n)); });

    async function signOut(everywhere) {
      try { await ask('DELETE', everywhere ? '/v1/account/sessions' : '/v1/account/session', { as: asPlayer() }); } catch (e) {
        if (e.code !== 'no_session' && everywhere) return setText(said, says(e)); // here it can be forgotten all the same
      }
      leave(); dialog.shut();
      openDialog({ title: 'You are signed out', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, 'Your kingdoms stay on this device, and online for the next time you sign in.')), actions: [{ label: 'Close', cls: 'btn-rose', focus: true }] });
    }
    const askEverywhere = () => openDialog({ title: 'Sign out on all devices?', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, 'Every device stops saving online until you sign in there again. No kingdom is lost.')),
      actions: [{ label: 'Not now', cls: 'btn-plain', focus: true }, { label: 'Sign out', cls: 'btn-rose', run: () => signOut(true) }] });

    /** Everything online goes at once. An account made with Apple needs signing in once more, so that Apple forgets the game too. */
    async function askDelete() {
      const apple = session().provider === 'apple', note = h('p', { class: 'hint', role: 'status' }, apple ? 'Apple asks you to sign in once more, so that it forgets this game too.' : null);
      const sure = h('input', { type: 'checkbox', onchange: () => { gone.disabled = !sure.checked; } }), gone = button('btn-rose', 'Delete the account', null, 'destroy', { disabled: true });
      const anyway = button('btn-plain', 'Delete without Apple', null, null, { hidden: true });
      let code = null;
      if (apple) readyForAppleCode().then(run => { code = run; }, () => { anyway.hidden = false; });
      const ask1 = openDialog({ title: 'Delete the account?', cls: 'dialog-destroy', body: h('div', { class: 'dialog-body' },
        h('p', { class: 'reason' }, 'All kingdoms saved online and everything your account shows at the World Fair will be gone for good.'),
        h('p', { class: 'describe' }, 'The kingdoms on this device stay. What this device shared without the account stays at the fair until you remove it under “What I show”.'), note,
        h('label', { class: 'choice' }, sure, h('span', {}, 'Yes, delete everything online')), h('div', { class: 'dialog-actions' }, h('button', { type: 'button', class: 'btn btn-plain', onclick: () => ask1.shut() }, h('span', {}, 'Keep it')), anyway, gone)) });
      const run = async apple => {
        setText(note, 'One moment…');
        let answer;
        try { answer = await ask('POST', '/v1/account/delete', { as: asPlayer(), body: apple ? { apple } : {} }); } catch (e) { return setText(note, says(e)); }
        await online.forgotten(); leave(); ask1.shut(); dialog.shut();
        openDialog({ title: 'The account is deleted', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, 'Nothing of it is left online. The kingdoms on this device are still yours.'),
          answer?.appleRevoked === false && h('p', { class: 'reason' }, 'Apple still remembers this game. Remove it in the settings of your Apple Account, under Sign in with Apple.')), actions: [{ label: 'Close', cls: 'btn-rose', focus: true }] });
      };
      gone.addEventListener('click', once(gone, async () => {
        if (!apple) return run();
        if (!code) { anyway.hidden = false; return setText(note, says('provider_away')); }
        try { await run(await code()); } catch (e) { if (e instanceof Cancelled) return setText(note, 'Nothing was deleted.'); anyway.hidden = false; setText(note, says('provider_away')); }
      }));
      anyway.addEventListener('click', once(anyway, async () => { if (!sure.checked) return sure.focus(); await run(); }));
    }
  }
  function leave() { setSession(null); online.ended(); forgetProviders(); }

  return { shown, calls, state, show };
}
