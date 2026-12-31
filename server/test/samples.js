// A kingdom out of the game itself, and small pictures.
import { deflateSync, crc32 } from 'node:zlib';
import { Game } from '../../kingdom-of-love-3d/js/rules/game.js';

export const saveOf = ({ start = null, day = 1, figures = [], ...more } = {}) => {
  const save = JSON.parse(JSON.stringify(new Game(undefined, 5, 'normal', start)));
  return { ...save, day, figures: [...save.figures, ...figures], ...more };
};
export { Game };

function chunk(name, data = Buffer.alloc(0)) {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length); b.write(name, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
  return b;
}
export function png(width = 96, height = 64) {
  const head = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 0, 0, 0, 0]); head.writeUInt32BE(width); head.writeUInt32BE(height, 4);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.alloc((width + 1) * height, 0))), chunk('IEND')]);
}
/** Only the outline of these two is right, and the outline is all the server reads. */
export function jpeg(width = 96, height = 64) {
  const size = Buffer.from([0xff, 0xc0, 0, 11, 8, 0, 0, 0, 0, 1, 1, 0x11, 0]); size.writeUInt16BE(height, 5); size.writeUInt16BE(width, 7);
  return Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0]), size, Buffer.from([0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0, 1, 2, 3, 0xff, 0xd9])]);
}
export function webp(width = 96, height = 64) {
  const b = Buffer.alloc(30); b.write('RIFF', 'latin1'); b.writeUInt32LE(22, 4); b.write('WEBPVP8X', 8, 'latin1'); b.writeUInt32LE(10, 16);
  b.writeUIntLE(width - 1, 24, 3); b.writeUIntLE(height - 1, 27, 3);
  return b;
}
export const dataUrl = (bytes, type = 'image/png') => `data:${type};base64,${bytes.toString('base64')}`;
export const sharing = (more = {}) => ({ name: 'Rosewood', save: saveOf(), picture: dataUrl(png()), ...more });
