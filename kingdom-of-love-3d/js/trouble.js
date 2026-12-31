// What to do when the game itself makes a mistake: go on if it can, and say so if it cannot. Knows nothing of the screen.

/**
 * Runs work(now) again and again, once for every picture. A mistake in one picture must not stop all that follow, as three.js would; one that comes back
 * in most of them is told with onGiveUp(error), once. now: milliseconds. After `calm` of them without a mistake everything is forgiven.
 */
export function steady(work, onGiveUp, { most = 30, calm = 5000 } = {}) {
  let count = 0, last = -Infinity;
  return now => {
    try { work(now); } catch (error) {
      if (now - last > calm) count = 0;
      last = now;
      if (++count === 1) console.error(error);
      if (count === most) onGiveUp(error);
    }
  };
}

const HARMLESS = ['AbortError', 'NotAllowedError']; // a sound or a share sheet that the browser or the player stopped
/** Whether a mistake nobody caught, an event of the window, is one of the game: extensions and other scripts make theirs on the same page. */
export function ours(event, origin) {
  const error = event.type === 'unhandledrejection' ? event.reason : event.error;
  if (!error || HARMLESS.includes(error.name)) return false;
  return `${event.filename ?? ''}\n${error.stack ?? ''}`.includes(`${origin}/`);
}
