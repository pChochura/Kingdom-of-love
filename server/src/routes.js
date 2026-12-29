// Every call there is, and what happens around each of them. API.md describes them for the game.
import * as accounts from './accounts.js';
import * as admin from './admin.js';
import * as calendar from './calendar.js';
import * as fair from './fair.js';
import * as online from './online.js';
import { corsFor, done, image, json, missing, Problem, problem, readJson } from './http.js';
import { slowDown } from './limits.js';
import { onlyOwner } from './who.js';
import { isId } from './secrets.js';

const SMALL = 8 * 1024, SAVE = 400 * 1024, SHARE = 640 * 1024; // bytes a call may have
const owner = run => async (call, body) => { await onlyOwner(call); return run(call, body); };

// method, path, what to do, and how much may be sent. What comes back is the answer; nothing is a 204.
const ROUTES = [
  ['GET', '/v1/fair/calendar', calendar.calendar],
  ['GET', '/v1/fair/kingdoms', fair.list],
  ['POST', '/v1/fair/kingdoms', fair.publish, SHARE, 201],
  ['GET', '/v1/fair/mine', fair.mine],
  ['GET', '/v1/fair/kingdoms/:id', fair.visit],
  ['PATCH', '/v1/fair/kingdoms/:id', fair.change, SHARE],
  ['DELETE', '/v1/fair/kingdoms/:id', fair.remove],
  ['GET', '/v1/fair/kingdoms/:id/picture', async call => { const { bytes, type } = await fair.picture(call); return image(bytes, type); }],
  ['PUT', '/v1/fair/kingdoms/:id/bouquet', call => fair.bouquet(call, true)],
  ['DELETE', '/v1/fair/kingdoms/:id/bouquet', call => fair.bouquet(call, false)],
  ['POST', '/v1/fair/kingdoms/:id/report', fair.report, SMALL],

  ['POST', '/v1/account/begin', accounts.begin],
  ['POST', '/v1/account/session', accounts.signIn, SMALL, 201],
  ['DELETE', '/v1/account/session', accounts.signOut],
  ['DELETE', '/v1/account/sessions', accounts.signOutEverywhere],
  ['GET', '/v1/account', accounts.about],
  ['POST', '/v1/account/claim', accounts.claim, SMALL],
  ['POST', '/v1/account/delete', accounts.close, SMALL],
  ['GET', '/v1/account/kingdoms', online.listSaves],
  ['POST', '/v1/account/kingdoms', online.addSave, SAVE, 201],
  ['GET', '/v1/account/kingdoms/:id', online.openSave],
  ['PUT', '/v1/account/kingdoms/:id', online.changeSave, SAVE],
  ['DELETE', '/v1/account/kingdoms/:id', online.removeSave],

  ['GET', '/v1/admin/reports', owner(admin.reports)],
  ['GET', '/v1/admin/kingdoms/:id', owner(admin.look)],
  ['PATCH', '/v1/admin/kingdoms/:id', owner(admin.hide), SMALL],
  ['DELETE', '/v1/admin/kingdoms/:id', owner(admin.erase)],
  ['DELETE', '/v1/admin/kingdoms/:id/reports', owner(admin.dismiss)],
  ['GET', '/v1/admin/calendar', owner(async call => ({ chosen: await calendar.chosenPeriods(call) }))],
  ['PUT', '/v1/admin/calendar/:period', owner(calendar.choose), SMALL],
  ['DELETE', '/v1/admin/calendar/:period', owner(calendar.unchoose)],
].map(([method, path, run, most, status]) => ({ method, at: new RegExp(`^${path.replace(/:(\w+)/g, '(?<$1>[\\w-]{1,40})')}$`), run, most, status }));

async function run(request, server) {
  const { url } = server, here = ROUTES.filter(r => r.at.test(url.pathname)), route = here.find(r => r.method === request.method);
  if (!here.length) throw missing();
  if (!route) throw new Problem(405, 'bad_method', 'This cannot be done here.', {}, { Allow: here.map(r => r.method).join(', ') });
  if (!(server.env.ADDRESS_KEY?.length >= 32)) throw new Problem(503, 'not_set_up', 'The server is not set up yet.');
  const call = { ...server, request, params: { ...route.at.exec(url.pathname).groups }, now: Date.now() };
  await slowDown(call);
  if (call.params.id !== undefined && !isId(call.params.id)) throw missing();
  const result = await route.run(call, route.most && await readJson(request, route.most));
  // Lists of rows from a DELETE or an UPDATE are of no interest to anybody.
  return result instanceof Response ? result : result === undefined || Array.isArray(result) ? done() : json(result, route.status);
}

/** server: { env, db, url, address }, see index.js. url: of the call, with the path as it stands in ROUTES. */
export async function answer(request, server) {
  const cors = corsFor(request, server.env);
  let response;
  try {
    if (!cors.ok) throw new Problem(403, 'bad_origin', 'Only the game can use this.');
    response = request.method === 'OPTIONS' ? done() : await run(request, server);
  } catch (e) {
    if (!(e instanceof Problem)) console.error(e?.name, e?.message); // never the address, the call or what was sent
    response = problem(e instanceof Problem ? e : new Problem(500, 'broken', 'Something went wrong here. Try again later.'));
  }
  for (const [name, value] of Object.entries(cors.headers)) response.headers.set(name, value);
  return response;
}
