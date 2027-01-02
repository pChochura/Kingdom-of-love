// What the Studio and the finished film have in common: the world as a shot wants it.
import { lightAt } from './shot.js';

export function createStage(film) {
  const { mist, cloudy } = film.page.world.inner; let much = 0, worn = '';
  film.thinSteam(); // the camera may stand right in it
  return {
    /** Season, weather and light of a shot. slowly: what changes does so over a second or two. */
    dress({ season, weather, severity, hour, mist, clouds }, slowly = false) {
      much = mist; cloudy.visible = clouds; film.light(...lightAt(hour));
      const now = [season, weather, severity].join(); if (now === worn) return;
      worn = now; film.weather(weather, severity); film.season(season, slowly);
    },
    /** Before every picture: the mist stays as thick as it is, and does not lift in the course of the morning. */
    hold() { Object.assign(mist, { much, age: 0, left: 1, lifted: false }); },
  };
}
