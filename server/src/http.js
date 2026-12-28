// Answers, errors and reading what is sent. Everything goes out as JSON, but for the pictures: no text of a player ever becomes a page.

/** Something is wrong with a call. code: for the game, see API.md. more: further fields of the answer. */
export class Problem extends Error {
  constructor(status, code, message, more = {}, headers = {}) { super(message); Object.assign(this, { status, code, more, headers }); }
}
export const bad = (code, message) => new Problem(400, code, message);
export const missing = () => new Problem(404, 'not_found', 'There is nothing here.');

const SAFE = { 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; sandbox", 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'cross-origin' };
export const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { ...SAFE, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
export const done = () => new Response(null, { status: 204, headers: { ...SAFE, 'Cache-Control': 'no-store' } });
/** A picture, which was checked when it came in. Kept by browsers for an hour only: it may be removed. */
export const image = (bytes, type) => new Response(bytes, { headers: { ...SAFE, 'Content-Type': type, 'Content-Disposition': 'inline; filename="kingdom"', 'Cache-Control': 'public, max-age=3600' } });
export const problem = p => json({ ...p.more, error: p.code, message: p.message }, p.status, p.headers);

/** The JSON object in a call. Stops reading as soon as there is more than allowed, whatever the call says about its length. */
export async function readJson(request, most) {
  const long = () => new Problem(413, 'too_large', `At most ${most} bytes can be sent here.`);
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') throw new Problem(415, 'not_json', 'Send application/json.');
  if (Number(request.headers.get('Content-Length')) > most) throw long();
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  let size = 0, text = '', body;
  const reader = request.body?.getReader();
  for (let part; reader && !(part = await reader.read()).done;) {
    if ((size += part.value.byteLength) > most) { await reader.cancel(); throw long(); }
    try { text += decoder.decode(part.value, { stream: true }); } catch { throw bad('bad_json', 'This is not UTF-8.'); }
  }
  try { body = JSON.parse(text + decoder.decode()); } catch { throw bad('bad_json', 'This is not JSON.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('bad_json', 'Send a JSON object.');
  return body;
}

/** What a browser has to hear before it lets a page read the answer. Only the pages of the game may. */
export function corsFor(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return { ok: true, headers: { Vary: 'Origin' } };
  if (!env.ORIGINS.split(',').map(o => o.trim()).includes(origin)) return { ok: false, headers: { Vary: 'Origin' } };
  return { ok: true, headers: { Vary: 'Origin', 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Expose-Headers': 'Retry-After', 'Access-Control-Max-Age': '86400' } };
}
