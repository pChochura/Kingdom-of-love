// Carries a kingdom to another browser inside a link. It stands behind the #, which browsers never send to a server.
const MARK = '#kingdom=', LONGEST = 200000;
const WEB = 'https://pchochura.github.io/Kingdom-of-love/kingdom-of-love-3d/'; // where a link made in the app leads: the app has no address of its own

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const toText = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const toBytes = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

/** The link that holds this kingdom. The first letter says how: z is packed, j is not, for browsers that cannot pack. */
export async function linkFor(game) {
  const plain = new TextEncoder().encode(JSON.stringify(game));
  const text = window.CompressionStream ? 'z' + toText(await through(plain, new CompressionStream('deflate-raw'))) : 'j' + toText(plain);
  return (window.Capacitor?.isNativePlatform() ? WEB : location.origin + location.pathname) + MARK + text;
}
export const holdsKingdom = text => text.includes(MARK);
/** What a link holds, not checked yet: that is up to new Game(). Throws when it is damaged. */
export async function readLink(text) {
  const code = text.slice(text.indexOf(MARK) + MARK.length).replace(/\s/g, '');
  if (!holdsKingdom(text) || code.length > LONGEST || !/^[zj][\w-]+$/.test(code)) throw new Error('Not a link with a kingdom');
  const bytes = toBytes(code.slice(1));
  return JSON.parse(new TextDecoder().decode(code[0] === 'z' ? await through(bytes, new DecompressionStream('deflate-raw')) : bytes));
}
