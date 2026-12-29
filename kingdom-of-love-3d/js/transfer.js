// Carries a kingdom to another browser inside a link: to go on playing it there, or only to look around. It stands behind the #, which browsers never send to a server.
const KINGDOM = '#kingdom=', VISIT = '#visit=', LONGEST = 200000, MOST = 4e6; // letters of a link, and bytes of what is packed in it
const WEB = 'https://pchochura.github.io/Kingdom-of-love/kingdom-of-love-3d/'; // where a link made in the app leads: the app has no address of its own

/** Sends bytes through a stream. A small link can unpack to anything, so there is an end to it. */
async function through(bytes, stream) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = [];
  for (let size = 0, piece; !(piece = await reader.read()).done; parts.push(piece.value)) if ((size += piece.value.length) > MOST) { reader.cancel().catch(() => {}); throw new Error('Too much in one link'); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
const toText = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const toBytes = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

/** Where the game is found by others. */
export const homeAddress = () => window.Capacitor?.isNativePlatform() ? WEB : location.origin + location.pathname;
/** The first letter says how: z is packed, j is not, for browsers that cannot pack. */
async function link(mark, what) {
  const plain = new TextEncoder().encode(JSON.stringify(what));
  const text = window.CompressionStream ? 'z' + toText(await through(plain, new CompressionStream('deflate-raw'))) : 'j' + toText(plain);
  return homeAddress() + mark + text;
}
const codeIn = (text, mark) => text.slice(text.indexOf(mark) + mark.length).replace(/\s/g, '');
async function read(text, mark) {
  const code = codeIn(text, mark);
  if (!text.includes(mark) || code.length > LONGEST || !/^[zj][\w-]+$/.test(code)) throw new Error('Not a link with a kingdom');
  const bytes = toBytes(code.slice(1));
  return JSON.parse(new TextDecoder().decode(code[0] === 'z' ? await through(bytes, new DecompressionStream('deflate-raw')) : bytes));
}

/** The link that holds this kingdom, to go on with it elsewhere. */
export const linkFor = game => link(KINGDOM, game);
export const holdsKingdom = text => text.includes(KINGDOM);
/** What a link holds, not checked yet: that is up to new Game(). Throws when it is damaged. */
export const readLink = text => read(text, KINGDOM);

/**
 * A kingdom as others may have it. The player only shares the name they see on the page: that of an earlier kingdom, which the save still holds, stays here,
 * and so does the time at which they last played, which a long journey notes.
 */
export function forOthers(game) {
  const save = JSON.parse(JSON.stringify(game));
  if (save.old) save.old.name = '';
  for (const v of save.voyages) if (v.seen) v.seen = null;
  return save;
}
/** The link that shows this kingdom to others, see visit.js. */
export const visitLinkFor = (game, name) => link(VISIT, { name, save: forOthers(game) });
export const holdsVisit = text => text.includes(VISIT);
/** What such a link shows: { name, save }, neither of them checked. Throws when it is damaged. */
export async function readVisit(text) { const { name, save } = await read(text, VISIT); return { name, save }; }
/** The end of the address at which this page opens it. */
export const visitAddress = text => VISIT + codeIn(text, VISIT);
