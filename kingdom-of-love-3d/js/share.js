// Showing a kingdom to others: a picture of it, and a link with which they look around in it, see visit.js. Nothing leaves the device before the player presses a button here.
import { h, button, setText, people } from './dom.js';
import { tx, tr } from './lang.js';

/** Only in the app: asks a plugin of Capacitor. The web view of Android has no share sheet of its own. */
const native = window.Capacitor?.isNativePlatform() ? (plugin, method, options) => window.Capacitor.nativePromise(plugin, method, options) : null;
const sheet = what => native ? native('Share', 'share', what) : navigator.share(what);
/** Closing the share sheet without choosing is no failure. */
const closed = e => e?.name === 'AbortError' || /cancel/i.test(e?.message ?? '');

const PICTURE = 'kingdom-of-love.jpg', bytesOf = image => Uint8Array.from(atob(image.split(',')[1]), c => c.charCodeAt(0));
const fileOf = image => new File([bytesOf(image)], PICTURE, { type: 'image/jpeg' });
const sharesFiles = () => Boolean(native || navigator.canShare?.({ files: [new File(['x'], PICTURE, { type: 'image/jpeg' })] }));
/** Gives the picture to the share sheet, or saves it where there is none. */
async function sendPicture(image) {
  if (native) { const { uri } = await native('Filesystem', 'writeFile', { path: PICTURE, data: image.split(',')[1], directory: 'CACHE' }); return sheet({ files: [uri] }); }
  if (sharesFiles()) return sheet({ files: [fileOf(image)] });
  const url = URL.createObjectURL(fileOf(image));
  h('a', { href: url, download: PICTURE }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** A name somebody typed: never translated, and only ever text. */
export const typed = name => h('bdi', { translate: 'no' }, document.createTextNode(name));
/** Day, people and islands in one line. */
export const factsOf = game => { const n = game.settled.length; return [tx`Day ${game.day}`, tr(people(game.population)), n > 0 && (n === 1 ? tr('1 island') : tx`${n} islands`)].filter(Boolean).join(' · '); };
/** The picture to share, as a data URL. view: a canvas with the town, 4 wide to 2.5 high. */
export function drawCard(view, name, facts) {
  const card = document.createElement('canvas'), c = card.getContext('2d'), side = 48;
  card.width = 1200; card.height = 900;
  c.fillStyle = '#fff6e0'; c.fillRect(0, 0, 1200, 900);
  c.drawImage(view, 0, 0, 1200, 750);
  c.fillStyle = '#402504'; c.textBaseline = 'alphabetic';
  c.font = '800 54px "Sansita Swashed", serif'; c.fillText(name, side, 818, 1200 - 2 * side);
  c.font = '400 30px Andika, sans-serif'; c.fillText(facts, side, 868, 700);
  c.font = '600 32px "Sansita Swashed", serif'; c.fillStyle = '#b02a45'; c.textAlign = 'right'; c.fillText(tr('Kingdom of Love'), 1200 - side, 868, 380);
  return card.toDataURL('image/jpeg', 0.9);
}

/** A field with a link that is just being made, and what can be done with it. copied: what to say then. */
export function linkBox(label, copied, making) {
  const link = h('input', { type: 'text', class: 'link-field', 'aria-label': label, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', readonly: true, onfocus: () => link.select() });
  const said = h('p', { class: 'hint', role: 'status' }), say = text => setText(said, text);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link.value); } catch { // some built-in browsers only know the old way
      link.focus(); link.setSelectionRange(0, link.value.length);
      if (!document.execCommand('copy')) return say('Copy the link in the field yourself.');
    }
    say(copied);
  };
  const share = () => sheet({ url: link.value }).catch(e => closed(e) || say('Sharing did not work here. Copy the link instead.'));
  const buttons = [button('btn-rose', 'Copy the link', copy, 'check', { disabled: true }), (native || navigator.share) && button('btn-wood', 'Share', share, 'move', { disabled: true })].filter(Boolean);
  making.then(url => { link.value = url; for (const b of buttons) b.disabled = false; }, () => say('The link could not be made in this browser.'));
  return [link, h('div', { class: 'link-buttons' }, buttons), said];
}

/** what: { image, link }: the picture as others will get it, and the link on its way. */
export function showShare(openDialog, game, { image, link }) {
  const said = h('p', { class: 'hint', role: 'status' });
  const send = () => sendPicture(image).catch(e => closed(e) || setText(said, 'The picture could not be shared here.'));
  openDialog({ title: 'Show your kingdom', cls: 'dialog-move', body: h('div', { class: 'dialog-body' },
    image && [h('img', { class: 'postcard share-card', src: image, alt: 'The picture that others get' }),
      h('div', { class: 'link-buttons' }, button('btn-rose', sharesFiles() ? 'Share the picture' : 'Save the picture', send, 'move')), said],
    h('h3', {}, 'A link to look around'),
    h('p', { class: 'describe' }, tx`Whoever opens it walks through your kingdom as it is on day ${game.day} and sees its name and all its numbers. They can change nothing.`),
    game.old?.name && h('p', { class: 'hint' }, 'They also see the old kingdom across the sea and its name: ', typed(game.old.name)),
    h('p', { class: 'reason' }, 'The link holds the whole kingdom. Once you have sent it, you cannot take it back.'),
    linkBox('Link to look around', 'Copied. Whoever gets the link can look around.', link)) });
}
