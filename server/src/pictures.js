// Whether a picture is what it says. Only its outline is read, from the first byte to the last: nothing may follow it, and its size must be sensible.
import { bad } from './http.js';

export const LARGEST = 200 * 1024; // bytes
const LEAST = 64, MOST = 1600; // pixels on a side
const TYPES = { 'image/jpeg': jpeg, 'image/png': png, 'image/webp': webp };

const letters = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n));
const view = b => new DataView(b.buffer, b.byteOffset, b.byteLength);

// Each gives [width, height], or nothing when something is wrong. Reading past the end throws.
function png(b) {
  const v = view(b);
  if (v.getUint32(0) !== 0x89504e47 || v.getUint32(4) !== 0x0d0a1a0a || v.getUint32(8) !== 13 || letters(b, 12, 4) !== 'IHDR') return;
  for (let at = 8, data = false; ;) {
    const length = v.getUint32(at), name = letters(b, at + 4, 4);
    if (!/^[A-Za-z]{4}$/.test(name) || name === 'acTL') return; // no moving pictures
    at += 12 + length;
    if (at > b.length) return;
    data ||= name === 'IDAT';
    if (name === 'IEND') return data && length === 0 && at === b.length ? [v.getUint32(16), v.getUint32(20)] : undefined;
  }
}
function jpeg(b) {
  const v = view(b);
  if (v.getUint16(0) !== 0xffd8 || v.getUint16(b.length - 2) !== 0xffd9) return;
  for (let at = 2, size; ;) {
    if (b[at] !== 0xff) return;
    const kind = v.getUint8(at + 1), length = v.getUint16(at + 2);
    if (kind < 0xc0 || kind >= 0xd0 && kind <= 0xd9 || length < 2) return;
    if (kind === 0xda) return size;
    if ([0xc0, 0xc1, 0xc2].includes(kind)) size = [v.getUint16(at + 7), v.getUint16(at + 5)];
    at += 2 + length;
  }
}
function webp(b) {
  const v = view(b), name = letters(b, 12, 4);
  if (letters(b, 0, 4) !== 'RIFF' || letters(b, 8, 4) !== 'WEBP' || v.getUint32(4, true) + 8 !== b.length) return;
  for (let at = 12; at < b.length;) { at += 8 + v.getUint32(at + 4, true); at += at % 2; if (at > b.length) return; }
  const three = at => b[at] | b[at + 1] << 8 | b[at + 2] << 16;
  if (name === 'VP8 ') return three(23) === 0x2a019d ? [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff] : undefined;
  if (name === 'VP8L') { const n = v.getUint32(21, true); return b[20] === 0x2f ? [(n & 0x3fff) + 1, (n >>> 14 & 0x3fff) + 1] : undefined; }
  if (name === 'VP8X') return b[20] & 2 ? undefined : [three(24) + 1, three(27) + 1]; // no moving pictures
}

/** Reads what canvas.toDataURL() gives. Returns { type, base64 }. */
export function readPicture(url) {
  const wrong = () => bad('bad_picture', `The picture has to be a JPEG, PNG or WebP of ${LEAST} to ${MOST} pixels on a side and at most ${LARGEST} bytes.`);
  const [, type, base64] = typeof url === 'string' && url.length < LARGEST * 1.4 && /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(url) || [];
  if (!type) throw wrong();
  let size, bytes;
  try { bytes = bytesOf(base64); size = TYPES[type](bytes); } catch { throw wrong(); }
  if (!size || bytes.length > LARGEST || size.some(n => n < LEAST || n > MOST)) throw wrong();
  return { type, base64 };
}
export const bytesOf = base64 => Uint8Array.from(atob(base64), c => c.charCodeAt(0));
