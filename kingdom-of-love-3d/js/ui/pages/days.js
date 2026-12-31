// What a day brings: visitors, festivals, the weather and the seasons.
import { tr, tx } from '../../language/lang.js';
import { LANDS } from '../../rules/game.js';
import { labelOf } from '../../rules/kingdom.js';
import { EFFECTS, SEVERITY_NAMES, WEATHER } from '../../rules/weather.js';
import { ICONS, cash, days, h, icon, percent, setText, signedLove } from '../dom.js';
import { guestRow } from './mega.js';

/** What a day brings: visitors, festivals, weather and seasons. */
export function addDays(ui) {
  const { onVisitorAnswer, onFestival, dayNo, row, figureHead, blockedBy, openDialog, openPanel, weatherIcon, weatherName, weatherNext, weatherButton } = ui;
  // ---------- visitor, festival, seasons, journal, menu ----------
  function showVisitor(game) {
    const v = game.visitor;
    if (!v) return;
    const left = v.until - game.day;
    const dialog = openDialog({ title: v.name, cls: 'dialog-visitor', body: h('div', { class: 'dialog-body' },
      h('div', { class: 'visitor-words' }, icon('guest'), h('p', { class: 'describe' }, v.text)),
      h('ul', { class: 'answers' }, v.choices.map(c => { const no = blockedBy(c); return h('li', {}, h('button', { type: 'button', class: 'answer', disabled: !!no, onclick: () => { dialog.shut(); onVisitorAnswer?.(c.id); } }, h('b', {}, c.label), c.text && h('span', {}, c.text), no && h('span', { class: 'why' }, no))); })),
      h('p', { class: 'hint' }, left <= 1 ? 'Leaves tomorrow. You can close this and decide later today.' : tx`Stays ${days(left)}. You can close this and decide later.`)) });
  }
  function showFestival(game) {
    const on = game.festival, o = game.festivalOffer(), no = blockedBy(o);
    openDialog({ title: on ? on.feast ? 'A feast for everyone' : on.ball ? 'The winter ball is on' : 'The festival is on' : 'Hold a festival?', cls: 'dialog-upgrade', body: h('div', { class: 'dialog-body' }, figureHead('Plaza', on ? tx`It lasts until day ${on.until}` : 'Music, lanterns and dancing', !on && h('p', { class: 'price' }, icon('coin'), cash(o.cost))),
      h('dl', { class: 'facts' }, !on && o.days > 0 && row('moon', 'Lasts', days(o.days)), (on ?? o).love ? row('heart', 'Love a day', signedLove((on ?? o).love), null, 'gain') : null, (on ?? o).income ? row('coin', 'Money a day', `+${percent((on ?? o).income + 1e-9)}`, null, 'gain') : null,
        !on && o.played ? row('star', 'Music', `+${percent(o.played)}`, 'Your own instruments make it stronger. This is counted already.', 'gain') : null,
        guestRow(row, on ?? o, on?.games || on?.ball)),
      on?.feast && h('p', { class: 'hint' }, 'All bars were full for five nights, so your people celebrate on their own.'),
      !on && no && h('p', { class: 'reason' }, no)),
      actions: on ? [{ label: 'Close', focus: true }] : [{ label: 'Not now', cls: 'btn-plain', focus: !!no }, { label: 'Hold the festival', cls: 'btn-rose', icon: 'flags', disabled: !!no, focus: !no, run: () => onFestival?.() }] });
  }
  /** What the weather is now, and what it will be tomorrow. */
  function showWeather(game) {
    weatherButton.hidden = !game.hasWeather;
    if (weatherButton.hidden) return;
    const now = game.weather, next = game.outlook(2)[1], w = WEATHER[now.id], detail = game.station.level > 0;
    if (weatherButton.dataset.weather !== now.id) { weatherButton.dataset.weather = now.id; weatherIcon.innerHTML = ICONS[`w-${now.id}`]; }
    weatherButton.dataset.tone = now.id === 'fair' ? 'plain' : w.good ? 'good' : 'bad';
    setText(weatherName, now.id === 'fair' ? tr(w.name) : `${tr(w.name)} ${now.day}/${now.length}`);
    setText(weatherNext, next && next.id !== now.id ? tx`Then ${WEATHER[next.id].name.toLowerCase()}` : '');
    weatherButton.title = now.id === 'fair' ? tx`${w.name}. ${w.text}` : tx`${w.name}${detail ? `, ${SEVERITY_NAMES[now.severity].toLowerCase()}` : ''}. ${w.text}`;
    weatherButton.setAttribute('aria-label', weatherButton.title);
  }
  /** Days that come one after the other with the same weather are one line. */
  const spansOf = list => list.reduce((out, d) => {
    const last = out.at(-1);
    if (last && last.id === d.id && last.severity === d.severity && last.to === d.day - 1) last.to = d.day;
    else out.push({ id: d.id, severity: d.severity, from: d.day, to: d.day });
    return out;
  }, []);
  function showForecast(game) {
    const now = game.weather, w = WEATHER[now.id], range = game.lookahead, level = game.station.level;
    const upcoming = spansOf(game.outlook(range).slice(1).filter(d => d.id !== 'fair')).filter(s => s.from > game.day);
    const effects = id => Object.entries(EFFECTS[id]?.income ?? {}).map(([type, m]) => `${type === 'all' ? tr('Everything') : tr(labelOf(type))} ${m > 1 ? '+' : '−'}${Math.round(Math.abs(m - 1) * 100)}%`).join(', ');
    const spanText = sp => sp.from === sp.to ? tx`Day ${dayNo(sp.from)}` : tx`Days ${dayNo(sp.from)} to ${dayNo(sp.to)}`;
    const row = sp => h('li', {}, icon(`w-${sp.id}`, 'rank-mark'), h('div', {}, h('b', {}, WEATHER[sp.id].name, level > 0 && h('span', { class: 'badge' }, SEVERITY_NAMES[sp.severity])), h('p', {}, spanText(sp), ' · ', WEATHER[sp.id].tip || WEATHER[sp.id].text)));
    const seasons = game.seasonsOf();
    const today = () => [
        h('div', { class: 'weather-today' }, icon(`w-${now.id}`, 'weather-big'), h('div', {}, h('p', {}, w.text), now.id !== 'fair' && h('p', { class: 'hint' }, level > 0 ? tx`${SEVERITY_NAMES[now.severity]} spell.` : 'A weather station tells how bad it is.'), effects(now.id) && h('p', { class: 'hint' }, effects(now.id)), w.tip && h('p', { class: 'hint' }, w.tip))),
        h('p', { class: 'hint' }, level ? tx`Your weather station sees ${range} days ahead.` : 'Without a weather station you see two days ahead. A station sees further and tells how bad it will be.'),
        upcoming.length ? h('ol', { class: 'ranks seasons' }, upcoming.map(row)) : h('p', { class: 'describe' }, 'Nothing special is coming.'),
        h('p', { class: 'hint' }, tx`This year: ${seasons.map(s => `${tr(s.name)} ${s.days}`).join(' · ')}`)];
    const climates = () => h('ul', { class: 'climates' }, game.climates.map(c => h('li', {}, h('b', {}, c.land.name), h('p', {}, [...c.worse.map(id => tx`${WEATHER[id].name} hits harder`), ...c.better.map(id => tx`${WEATHER[id].name} is milder`)].join(', ')))));
    openPanel({ cls: 'dialog-ranks dialog-weather', pages: { home: { title: now.id === 'fair' ? w.name : tx`${w.name}, day ${now.day} of ${now.length}`, tabs: () => [{ id: 'today', label: 'Weather', render: today }, game.climates.length > 0 && { id: 'islands', label: 'Islands', render: climates }] } } });
  }
  function showSeasons(game) {
    const here = game.seasonsOf(), next = game.seasonsOf(game.year + 1);
    openDialog({ title: tx`${game.season.name}, day ${game.seasonDay} of ${game.season.days}`, cls: 'dialog-ranks', body: h('div', { class: 'dialog-body' }, h('ol', { class: 'ranks seasons' }, here.map(s =>
      h('li', { class: s.id === game.season.id ? 'now' : '' }, icon(s.id, 'rank-mark'), h('div', {}, h('b', {}, s.name, h('span', { class: 'badge' }, tx`${s.days} days`), s.id === game.season.id && h('span', { class: 'badge' }, 'Now')), h('p', {}, s.text))))),
      game.hasWeather && h('p', { class: 'hint' }, tx`Next year: ${next.map(s => `${tr(s.name)} ${s.days}`).join(' · ')}`),
      LANDS.filter(l => game.ownSeason(l) && game.isOpen(l)).map(l => h('p', { class: 'hint' }, tx`${l.name} has a season of its own: ${game.seasonAt(l).name.toLowerCase()}.`))) });
  }
  Object.assign(ui, { showVisitor, showFestival, showWeather, showForecast, showSeasons });
}
