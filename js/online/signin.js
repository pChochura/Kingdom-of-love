// Signing in with Google or Apple, on the web and in the app: only this file knows how each of them wants it. They get a random number from the server and give a token that
// holds it; the token and the proof then make a session, see server/API.md. Neither is asked for a name or an e-mail address.
import { h, button } from '../ui/dom.js';
import { language } from '../language/lang.js';
import { GOOGLE_WEB, GOOGLE_IOS, APPLE_WEB, APPLE_IOS, APPLE_RETURN } from './config.js';
import { ask, served, setSession } from './remote.js';

const platform = globalThis.window?.Capacitor?.isNativePlatform() ? window.Capacitor.getPlatform() : 'web';
const plugin = (name, method, options) => window.Capacitor.nativePromise(name, method, options);
const GOOGLE = platform === 'ios' ? GOOGLE_IOS : GOOGLE_WEB, APPLE = platform === 'ios' ? APPLE_IOS : APPLE_WEB;
/** Whether there is any way to sign in here. */
export const canSignIn = served && Boolean(GOOGLE || APPLE);

/** The player changed their mind: nothing went wrong. */
export class Cancelled extends Error {}
const wasCancelled = e => e instanceof Cancelled || /cancel|popup_closed|dismiss/i.test(`${e?.error ?? ''} ${e?.code ?? ''} ${e?.message ?? ''}`) || e?.code === '1001';

const scripts = new Map();
/** Loads a script of Google or Apple, and only when somebody is about to sign in. */
function script(src) {
  if (!scripts.has(src)) scripts.set(src, new Promise((done, failed) => {
    const el = h('script', { src, async: true, onload: done, onerror: () => { scripts.delete(src); el.remove(); failed(new Error('No script')); } });
    document.head.append(el);
  }));
  return scripts.get(src);
}
const appleScript = () => script('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js');
const appleReady = nonce => window.AppleID.auth.init({ clientId: APPLE, scope: '', redirectURI: APPLE_RETURN, usePopup: true, ...(nonce && { nonce }) });

/** Android has no Apple of its own: its page opens in a tab of the browser, and apple.html brings the answer back into the app. */
function appleInTab(nonce) {
  const state = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\W/g, '-');
  const page = `https://appleid.apple.com/auth/authorize?${new URLSearchParams({ client_id: APPLE, redirect_uri: APPLE_RETURN, response_type: 'code id_token', response_mode: 'fragment', state, ...(nonce && { nonce }) }).toString().replaceAll('+', '%20')}`;
  return new Promise((done, failed) => {
    const ears = [], end = run => { for (const e of ears) Promise.resolve(e).then(x => x?.remove?.()).catch(() => {}); run(); };
    ears.push(window.Capacitor.addListener('App', 'appUrlOpen', ({ url }) => {
      const said = new URLSearchParams(String(url).split('#')[1] ?? '');
      if (!String(url).startsWith('com.pointlessgames.kingdomoflove://apple') || said.get('state') !== state) return; // not the answer to this question
      plugin('Browser', 'close').catch(() => {});
      end(() => said.get('code') ? done({ token: said.get('id_token'), code: said.get('code') }) : failed(new Cancelled()));
    }));
    ears.push(window.Capacitor.addListener('Browser', 'browserFinished', () => setTimeout(() => end(() => failed(new Cancelled())), 1500))); // the answer may come a moment later
    plugin('Browser', 'open', { url: page }).catch(e => end(() => failed(e)));
  });
}
/** Asks Apple. Gives { token, code }. On the web the window may only open right after a press, so appleScript() and appleReady() come before that. */
async function askApple(nonce) {
  if (platform === 'android') return appleInTab(nonce);
  if (platform === 'ios') {
    await plugin('SocialLogin', 'initialize', { apple: { clientId: APPLE, useProperTokenExchange: true } });
    const { result } = await plugin('SocialLogin', 'login', { provider: 'apple', options: { scopes: [], ...(nonce && { nonce }) } });
    return { token: result.idToken, code: result.authorizationCode };
  }
  const { authorization } = await window.AppleID.auth.signIn();
  return { token: authorization.id_token, code: authorization.code };
}
async function askGoogle(nonce) {
  await plugin('SocialLogin', 'initialize', { google: { webClientId: GOOGLE_WEB, ...(GOOGLE_IOS && { iOSClientId: GOOGLE_IOS }), mode: 'online', skipAuthOnlyAuthorizationAfterSignIn: true } });
  return (await plugin('SocialLogin', 'login', { provider: 'google', options: { nonce } })).result.idToken;
}

/**
 * Fills a box with the buttons for signing in. onBusy(on): while the server is asked. onDone({ fresh }): somebody signed in. onFail(code): 'away', 'bad_token' or another code of the server.
 * Returns what ends it: the number from the server only holds for ten minutes, so it is asked for again while the buttons are there.
 */
export function signInButtons(box, { onBusy, onDone, onFail }) {
  let begun = null, timer = 0, over = false, asking = false;
  async function finish(provider, token) {
    onBusy(true);
    try {
      const { session, fresh } = await ask('POST', '/v1/account/session', { body: { provider, token, proof: begun.proof } });
      if (!setSession({ token: session, provider })) throw Object.assign(new Error('Not kept'), { code: 'unkept' });
      over = true; clearTimeout(timer); onDone({ fresh: fresh === true });
    } catch (e) { onFail(e.code ?? 'away'); draw(); } finally { onBusy(false); }
  }
  const press = (provider, run) => async () => {
    if (asking || over) return;
    asking = true;
    try { const token = await run(); await finish(provider, token); } catch (e) { if (!wasCancelled(e)) { onFail('away'); draw(); } } finally { asking = false; }
  };
  /** The number, the scripts, then the buttons. Google wants its own button on the web. */
  async function draw() {
    clearTimeout(timer);
    try {
      const [{ nonce, proof }] = await Promise.all([ask('POST', '/v1/account/begin'), platform === 'web' && GOOGLE && script('https://accounts.google.com/gsi/client').catch(() => {}), platform === 'web' && APPLE && appleScript().catch(() => {})]);
      if (over || !box.isConnected) return;
      begun = { nonce, proof };
      const made = [];
      if (GOOGLE && platform !== 'web') made.push(button('sign-google', 'Sign in with Google', press('google', () => askGoogle(nonce)), 'google'));
      else if (GOOGLE && window.google?.accounts?.id) {
        const place = h('div', { class: 'google-place' });
        window.google.accounts.id.initialize({ client_id: GOOGLE, nonce, callback: a => { if (!over && a?.credential) finish('google', a.credential); }, auto_select: false, use_fedcm_for_button: true, button_auto_select: false });
        window.google.accounts.id.renderButton(place, { type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', width: 280, locale: language });
        made.push(place);
      }
      if (APPLE && (platform !== 'web' || window.AppleID)) {
        if (platform === 'web') appleReady(nonce);
        made.push(button('sign-apple', 'Sign in with Apple', press('apple', async () => (await askApple(nonce)).token), 'apple'));
      }
      if (!made.length) return onFail('away', true);
      box.replaceChildren(...made);
      timer = setTimeout(() => { if (box.isConnected && !asking) draw(); }, 9 * 60000);
    } catch (e) { onFail(e.code ?? 'away', true); }
  }
  draw();
  return { end() { over = true; clearTimeout(timer); }, again: draw };
}

/** For deleting an account made with Apple: gets everything ready, then gives what signs in once more and brings the code that the server needs to take back the permission. */
export async function readyForAppleCode() {
  if (!APPLE) throw new Error('No Apple here');
  if (platform === 'web') { await appleScript(); appleReady(); }
  return async () => {
    try { const { code } = await askApple(); if (!code) throw new Error('No code'); return { code, client: APPLE, ...(platform !== 'ios' && { redirect: APPLE_RETURN }) }; } catch (e) { throw wasCancelled(e) ? new Cancelled() : e; }
  };
}
/** Google must not sign the same person in again by itself. */
export function forgetProviders() {
  window.google?.accounts?.id?.disableAutoSelect();
  if (platform !== 'web' && GOOGLE) plugin('SocialLogin', 'initialize', { google: { webClientId: GOOGLE_WEB, ...(GOOGLE_IOS && { iOSClientId: GOOGLE_IOS }) } }).then(() => plugin('SocialLogin', 'logout', { provider: 'google' })).catch(() => {});
}
