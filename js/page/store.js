// Browser storage for the settings: a convenience, the game works without it. The kingdoms are in saves/.
export const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; /* private window */ } },
};
export const SOUND = 'kingdom-of-love-sound', AMBIENCE = 'kingdom-of-love-ambience', SAVER = 'kingdom-of-love-saver', POPS = 'kingdom-of-love-pops', WAVED = 'kingdom-of-love-waved', // which signs to show, and those waved away
  BATTLES = 'kingdom-of-love-battles', // whether they are shown or only told
  GUIDED = 'kingdom-of-love-guided', // whether the first days need no showing any more
  PACE = 'kingdom-of-love-pace', // the hour of the day
  RESUME = 'kingdom-of-love-resume';
