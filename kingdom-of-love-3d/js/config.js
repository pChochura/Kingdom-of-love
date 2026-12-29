// The one place that says where the server of the game is and how players sign in. While SERVER is empty there is no World Fair and there are no accounts:
// nothing of them shows, and nothing is ever asked from a server. An id that is empty hides its button. None of this is secret; how to get it stands in app/README.md.
export const SERVER = 'https://iwyrywyqjowzxcjcnujk.supabase.co/functions/v1/kingdom'; // https://REFERENCE.supabase.co/functions/v1/kingdom, without a slash at the end
export const GOOGLE_WEB = '589278083849-dl3sngrnsrotu738dsdq41k2v4msjj9u.apps.googleusercontent.com'; // client id of the type Web: for browsers and the Android app
export const GOOGLE_IOS = ''; // client id of the type iOS
export const APPLE_WEB = ''; // Services ID: for browsers and the Android app
export const APPLE_IOS = ''; // the bundle id, once Sign in with Apple is turned on for it
/** Where Apple comes back to. It has to stand with the Services ID exactly like this. */
export const APPLE_RETURN = 'https://pchochura.github.io/Kingdom-of-love/kingdom-of-love-3d/apple.html';
