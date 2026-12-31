// What every part of the interface is made of: elements, icons, buttons and the words for numbers and figures.
import { RANKS, TYPES, DIFFICULTIES, labelOf } from './game.js';
import { kindOf, placesFor, isSea, num, dec, signedCash, signedLove } from './kingdom.js';
export { num, dec, signedCash, signedLove } from './kingdom.js';
import { tx, tr } from './lang.js';

export const svg = (body, view = '0 0 24 24') => `<svg viewBox="${view}" aria-hidden="true" focusable="false">${body}</svg>`;
export const line = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
export const HEART = 'M12 21C5 15.5 2 12 2 8.2 2 5.2 4.3 3 7 3c2 0 3.9 1.1 5 3 1.1-1.9 3-3 5-3 2.7 0 5 2.2 5 5.2 0 3.8-3 7.3-10 12.800z';
export const ICONS = {
  coin: svg('<circle cx="12" cy="12" r="10" fill="#a86a12"/><circle cx="12" cy="11.3" r="9" fill="#f2b632"/><circle cx="12" cy="11.3" r="6.2" fill="none" stroke="#b87a17" stroke-width="1.5"/><path d="M12 15c-2.6-2-3.6-3.2-3.6-4.6 0-1 .8-1.8 1.8-1.8.7 0 1.4.4 1.8 1 .4-.6 1.1-1 1.8-1 1 0 1.8.8 1.8 1.8 0 1.4-1 2.6-3.6 4.600z" fill="#a86a12"/>'),
  heart: svg(`<path d="${HEART}" fill="#d93a55"/><path d="M5.2 8.200c0-1.4.9-2.3 2.1-2.4" fill="none" stroke="#ffc2c6" stroke-width="1.8" stroke-linecap="round"/>`),
  love: svg(`<path d="${HEART}" fill="currentColor"/>`), // plain, for buttons
  broken: svg(`<path d="${HEART}" fill="#8d5a63"/><path d="M12 6l-2.5 4 4.5 2.5-3 4.5" fill="none" stroke="#fff3dc" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`),
  people: svg('<circle cx="16.5" cy="8" r="3.3" fill="#2f7f86"/><path d="M10.5 20c0-4.5 2.5-7 6-7s6 2.5 6 7z" fill="#2f7f86"/><circle cx="8.5" cy="7" r="4" fill="#7a3b69"/><path d="M1.5 20.500c0-5.2 3-8 7-8s7 2.8 7 8z" fill="#7a3b69"/>'),
  leaf: svg('<path d="M20.5 3.500C10 3 4 8 4 14.500c0 1.7.5 3.2 1.5 4.500C14 20 21 14 20.5 3.500z" fill="#4e8a35"/><path d="M3.5 21C6 15 10 11 15.5 8" fill="none" stroke="#2c5a22" stroke-width="1.8" stroke-linecap="round"/>'),
  drop: svg('<path d="M12 2.500c4 5 6.5 8.2 6.5 12a6.5 6.5 0 0 1-13 0c0-3.8 2.5-7 6.5-12z" fill="#2f7f86"/>'),
  lock: svg('<path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="4.5" y="10.5" width="15" height="11" rx="2.5" fill="currentColor"/>'),
  crown: svg('<path d="M3 18.500L2 7l5.5 4L12 4l4.5 7L22 7l-1 11.500z" fill="#f2b632" stroke="#a86a12" stroke-width="1.4" stroke-linejoin="round"/><circle cx="12" cy="14.5" r="1.8" fill="#d93a55"/>'),
  check: svg(line('M5 12.500l4.5 4.500L19 7')),
  ring: svg('<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2.4"/>'),
  arrow: svg(line('M5 12h13M13 6.500l5.5 5.5-5.5 5.5')),
  search: svg('<circle cx="10.500" cy="10.500" r="6" fill="none" stroke="currentColor" stroke-width="2.600"/>' + line('M15.200 15.200l5 5')),
  close: svg(line('M6 6l12 12M18 6L6 18')),
  info: svg('<circle cx="12" cy="5.5" r="1.9" fill="currentColor"/>' + line('M9.5 10.500H12V18.500M9 18.500h6.2')),
  up: svg(line('M12 19.500V5M5.5 11.500L12 5l6.5 6.5')),
  destroy: svg(line('M4.5 7h15M9.5 7V4.500h5V7M6.5 7l1 12.500h9l1-12.500M10.3 11v5M13.7 11v5')),
  hammer: svg('<path d="M4 8.500L9.5 3l6.5 4-1.5 1.5 1 1-3 3-1-1-1.5 1.500z" fill="currentColor"/><path d="M12 11.500l8 8" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/>'),
  dusk: svg('<path d="M2.500 17h19M6.500 20.500h11M6.500 14a5.500 5.500 0 0 1 11 0" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M12 3v2.500M4.200 6.700l1.800 1.700M19.800 6.700l-1.800 1.700" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  moon: svg('<path d="M20 14.500A8.5 8.5 0 1 1 10 4a7 7 0 0 0 10 10.500z" fill="currentColor"/><path d="M17 3.500l.8 1.9 1.9.8-1.9.8L17 8.900l-.8-1.9-1.9-.8 1.9-.8z" fill="currentColor"/>'),
  sound: svg('<path d="M3.5 9.500h3.500L12 5v14l-5-4.500H3.500z" fill="currentColor"/>' + line('M15.5 9a4.3 4.3 0 0 1 0 6M18 6a8.3 8.3 0 0 1 0 12')),
  battery: svg('<rect x="2.5" y="7" width="16" height="10" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5.5 10h5v4h-5zM20 10h1.5v4H20z" fill="currentColor"/>'),
  map: svg(line('M3.500 6.500l5.500-2.500 6 2.500 5.500-2.500v13.500l-5.500 2.500-6-2.500-5.500 2.500zM9 4v13.500M15 6.500V20')),
  globe: svg('<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.200"/><path d="M3 12h18M12 3c-6 5.500-6 12.500 0 18M12 3c6 5.500 6 12.500 0 18" fill="none" stroke="currentColor" stroke-width="2"/>'),
  mute: svg('<path d="M3.5 9.500h3.500L12 5v14l-5-4.500H3.500z" fill="currentColor"/>' + line('M16 9.500l5 5M21 9.500l-5 5')),
  ship: svg('<path d="M3 14.500h18l-3 5.500H6.500z" fill="currentColor"/><path d="M11 3v10H4.500C5 9 7.500 5 11 3zM13 5c3.500 1.500 5.500 4.500 6 8h-6z" fill="currentColor"/>'),
  tower: svg('<path d="M6.500 21V10L4 8V3h3.200v2h3.200V3h3.200v2h3.200V3H20v5l-2.500 2v11h-3.700v-3.300a1.800 1.800 0 0 0-3.600 0V21z" fill="currentColor"/>'),
  flag: svg('<path d="M6 21V4" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M7 4.500c4-2 7 2 12 0v9c-5 2-8-2-12 0z" fill="currentColor"/>'),
  tools: svg('<path d="M4 8.500L9.500 3l6.500 4-1.500 1.500 1 1-3 3-1-1-1.500 1.500z" fill="#6b4326"/><path d="M12 11.500l8 8" stroke="#a06a3c" stroke-width="3.600" stroke-linecap="round"/>'),
  keys: svg('<rect x="2" y="5.500" width="20" height="13" rx="2.500" fill="none" stroke="currentColor" stroke-width="2"/>' + line('M6.500 9.700h.01M10.200 9.700h.01M13.800 9.700h.01M17.500 9.700h.01M8 14.300h8')),
  menu: svg(line('M5 7h14M5 12h14M5 17h14')),
  book: svg('<path d="M12 6.500C9.500 4.500 6 4 2.500 4.500v14c3.500-.5 7 0 9.500 2 2.500-2 6-2.500 9.500-2v-14C18 4 14.500 4.500 12 6.500z" fill="currentColor"/><path d="M12 7v12.500M5 8.500c1.600 0 3 .3 4.300 1M5 12c1.600 0 3 .3 4.300 1M19 8.500c-1.600 0-3 .3-4.300 1M19 12c-1.600 0-3 .3-4.300 1" fill="none" stroke="#edbd74" stroke-width="1.500" stroke-linecap="round"/>'),
  spring: svg('<g fill="#e889a4" stroke="#a83c5e" stroke-width="1"><circle cx="12" cy="6.300" r="3.600"/><circle cx="17.500" cy="10.300" r="3.600"/><circle cx="15.400" cy="16.700" r="3.600"/><circle cx="8.600" cy="16.700" r="3.600"/><circle cx="6.500" cy="10.300" r="3.600"/></g><circle cx="12" cy="12" r="2.900" fill="#f2b632"/>'),
  summer: svg('<path d="M12 1.500v4M12 18.500v4M1.500 12h4M18.500 12h4M4.600 4.600l2.800 2.800M16.600 16.600l2.800 2.800M19.400 4.600l-2.800 2.800M7.400 16.600l-2.800 2.800" stroke="#a86a12" stroke-width="2.400" stroke-linecap="round"/><circle cx="12" cy="12" r="5.200" fill="#f2b632" stroke="#a86a12" stroke-width="1.400"/>'),
  autumn: svg('<path d="M12 2l2.200 4.300 3.300-1.300-.6 4.200 4.600.6-2.900 3.500 1.900 3-5.500.6L12 20l-3-3.100-5.500-.6 1.900-3-2.900-3.500 4.600-.6-.6-4.200 3.300 1.300z" fill="#d5702a" stroke="#8a3d10" stroke-width="1.200" stroke-linejoin="round"/><path d="M12 9v13.500" stroke="#8a3d10" stroke-width="1.700" stroke-linecap="round"/>'),
  winter: svg('<g fill="none" stroke="#27707f" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M3.300 7l17.400 10M20.700 7L3.300 17M9.500 3.800L12 6l2.500-2.200M9.500 20.200L12 18l2.500 2.200M3.500 10.200l3.200-.9-.8-3.200M20.500 13.800l-3.200.9.8 3.200M20.500 10.200l-3.200-.9.8-3.200M3.500 13.800l3.200.9-.8 3.200"/></g>'),
  'w-fair': svg('<g stroke="#e9a21c" stroke-width="1.800" stroke-linecap="round"><path d="M9 1.500v2M2.500 8h2M3.900 3.400l1.400 1.400M14.100 3.400l-1.400 1.400"/></g><circle cx="9" cy="8" r="3.600" fill="#f6c443"/><path d="M8 20h10.500a3.700 3.700 0 0 0 .5-7.350A5 5 0 0 0 9.600 12.200 4 4 0 0 0 8 20z" fill="#f4f7fb" stroke="#9db4c8" stroke-width="1"/>'),
  'w-rain': svg('<path d="M7 15h10.500a4 4 0 0 0 .6-7.950A5.500 5.500 0 0 0 7.600 5.700 4.700 4.700 0 0 0 7 15z" fill="#8aa3bd"/><g stroke="#2f77c4" stroke-width="2" stroke-linecap="round"><path d="M8 17.500l-1 3M12.500 17.500l-1 3M17 17.500l-1 3"/></g>'),
  'w-dry': svg('<g stroke="#e08a12" stroke-width="2" stroke-linecap="round"><path d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2.100 2.100M17.300 17.300l2.100 2.100M19.400 4.600l-2.100 2.100M6.700 17.300l-2.100 2.100"/></g><circle cx="12" cy="12" r="5" fill="#f6c443" stroke="#d58b14" stroke-width="1.200"/>'),
  'w-wind': svg('<g fill="none" stroke="#5d7f99" stroke-width="2.200" stroke-linecap="round"><path d="M3 9h11a2.800 2.800 0 1 0-2.800-2.800"/><path d="M3 13.500h15.500a2.800 2.800 0 1 1-2.800 2.800"/><path d="M3 18h7"/></g>'),
  'w-drought': svg('<path d="M1.500 15.500h21V21h-21z" fill="#c99a5b"/><path d="M5 15.500l2 3-1.500 2.500M11 15.500l-1 2.500 2.500 3M17 15.500l1.500 3-1 2.500" fill="none" stroke="#7d5427" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="8" r="4.500" fill="#f08a24" stroke="#c9620d" stroke-width="1.200"/>'),
  'w-cold': svg('<g fill="none" stroke="#3a86b8" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M3.300 7l17.400 10M20.700 7L3.300 17M9 3.500l3 2.500 3-2.500M9 20.500l3-2.500 3 2.500"/></g>'),
  'w-flood': svg('<path d="M7 12h10.500a3.700 3.700 0 0 0 .5-7.350A5 5 0 0 0 8.600 4.200 4 4 0 0 0 7 12z" fill="#6f879f"/><g stroke="#2f77c4" stroke-width="2" stroke-linecap="round"><path d="M8 14l-.8 2.500M12 14l-.8 2.500M16 14l-.8 2.500"/></g><path d="M1.500 19c2-2 3.500-2 5.500 0s3.500 2 5.500 0 3.500-2 5.500 0 2.500 1.500 4 0" fill="none" stroke="#2f77c4" stroke-width="2" stroke-linecap="round"/>'),
  'w-heat': svg('<rect x="9.500" y="2.500" width="5" height="13" rx="2.500" fill="#fff3dc" stroke="#b5502d" stroke-width="1.500"/><circle cx="12" cy="17.500" r="3.800" fill="#d9472b" stroke="#b5502d" stroke-width="1.500"/><path d="M12 6v11" stroke="#d9472b" stroke-width="2.200" stroke-linecap="round"/><g stroke="#e9a21c" stroke-width="1.700" stroke-linecap="round"><path d="M18 5l2-1M18.500 9h2.500M18 13l2 1"/></g>'),
  'w-storm': svg('<path d="M7 13h10.500a4 4 0 0 0 .6-7.950A5.500 5.500 0 0 0 7.600 3.700 4.700 4.700 0 0 0 7 13z" fill="#5a6d85"/><path d="M12.800 11.500L9.300 17.500h2.800l-1.300 5 4.700-7h-3z" fill="#f6c443" stroke="#c8920a" stroke-width="1" stroke-linejoin="round"/>'),
  station: svg('<g stroke="#4c5f73" stroke-width="2" stroke-linecap="round"><path d="M12 11v10.500M8 21.500h8"/></g><g fill="#f4efe3" stroke="#4c5f73" stroke-width="1.200"><circle cx="5" cy="9" r="2.500"/><circle cx="19" cy="9" r="2.500"/><circle cx="12" cy="3.800" r="2.500"/></g><path d="M5 9l7 2 7-2M12 6.300V11" fill="none" stroke="#4c5f73" stroke-width="1.500"/>'),
  guest: svg('<path d="M4.500 21c0-5 3-7.500 7.500-7.500s7.500 2.500 7.500 7.500z" fill="#2f7f86"/><circle cx="12" cy="10" r="4" fill="#e3ab7c"/><path d="M3.500 8.500h17l-3.500-1.700L15.500 2h-7L7 6.800z" fill="#7a3b69"/>'),
  shield: svg('<path d="M12 2l8 3v6c0 5.500-3.300 9-8 11-4.700-2-8-5.500-8-11V5z" fill="#2f7f86" stroke="#1d5359" stroke-width="1.300" stroke-linejoin="round"/><path d="M12 5.500v13" stroke="#cfe9ea" stroke-width="2"/><path d="M7 10.500h10" stroke="#cfe9ea" stroke-width="2"/>'),
  swords: svg('<g fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l12 12M20 4L8 16M13.500 18.500l5-5M10.500 18.500l-5-5M17 17l3.500 3.500M7 17l-3.500 3.500"/></g>'),
  hands: svg('<path d="M7.500 12.500l4 4c1 1 2.500 1 3.300 0l4.700-5.500c1.500-1.800 1.300-4.300-.4-5.700-1.700-1.300-4-1-5.400.6L12 8l-1.700-2C9 4.400 6.600 4 5 5.300c-1.800 1.400-2 4-.4 5.700z" fill="#e0566c"/><path d="M2.500 15l5 5c1.500 1.300 3 1.500 5 1.500h7" fill="none" stroke="#6b4326" stroke-width="2.600" stroke-linecap="round"/>'),
  bulb: svg('<path d="M12 2.500a6.500 6.500 0 0 0-3.800 11.800c.8.600 1.300 1.400 1.300 2.200h5c0-.8.5-1.600 1.300-2.200A6.500 6.500 0 0 0 12 2.500z" fill="#ffcf3f" stroke="#8a5a14" stroke-width="1.600"/><path d="M9.800 19h4.400M10.600 21.300h2.800" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/>'),
  star: svg('<path d="M12 2.500l2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.300l-5.900 3.200 1.200-6.500-4.800-4.600 6.600-.9z" fill="#f2b632" stroke="#a86a12" stroke-width="1.400" stroke-linejoin="round"/>'),
  alert: svg('<path d="M12 2.500L22.500 21h-21z" fill="#d98a2b" stroke="#8a4a0c" stroke-width="1.400" stroke-linejoin="round"/><path d="M12 9v5.500M12 17.700v.2" stroke="#402504" stroke-width="2.400" stroke-linecap="round"/>'),
  dot: svg('<circle cx="12" cy="12" r="4" fill="#b08748"/>'),
  reach: svg('<circle cx="12" cy="12" r="2.800" fill="#7a3b69"/><circle cx="12" cy="12" r="8.500" fill="none" stroke="#7a3b69" stroke-width="2.200" stroke-dasharray="4 3.300"/>'),
  crate: svg('<rect x="3" y="5" width="18" height="15" rx="2" fill="#c88a45" stroke="#6b3d14" stroke-width="1.500"/><path d="M3.500 10h17M3.500 15h17M8 5v15M16 5v15" stroke="#6b3d14" stroke-width="1.400"/>'),
  sheaf: svg('<path d="M12 21V9M12 13C8 13 6.500 10.500 6.500 7.500 10 7.500 12 9.500 12 13zM12 13c4 0 5.500-2.500 5.500-5.500C14 7.500 12 9.500 12 13zM12 18.500c-4 0-5.500-2.500-5.500-5.500 3.500 0 5.500 2 5.500 5.500zM12 18.500c4 0 5.500-2.500 5.500-5.500-3.500 0-5.500 2-5.500 5.500zM12 8.500C10 7 10 4.500 12 2.500c2 2 2 4.500 0 6z" fill="#f2b632" stroke="#a86a12" stroke-width="1.200" stroke-linejoin="round"/>'),
  grip: svg('<g fill="currentColor"><circle cx="9" cy="6" r="1.700"/><circle cx="15" cy="6" r="1.700"/><circle cx="9" cy="12" r="1.700"/><circle cx="15" cy="12" r="1.700"/><circle cx="9" cy="18" r="1.700"/><circle cx="15" cy="18" r="1.700"/></g>'),
  home: svg('<path d="M5.5 11v8.500h13V11" fill="#fff8ec" stroke="#6b3f16" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 19.500v-5h4v5" fill="#2f7f86"/><path d="M2.5 12L12 3.500l9.500 8.500z" fill="#d0405a" stroke="#8c1f38" stroke-width="1.4" stroke-linejoin="round"/>'),
  undo: svg(line('M8.500 4.500L4 9l4.500 4.500M4.500 9H14a5.500 5.500 0 0 1 0 11H9')),
  turn: svg(line('M19.500 12a7.500 7.500 0 1 1-2.600-5.700M17.500 2.500v4.300h-4.300')),
  move: svg(line('M12 3v18M3 12h18M9.300 5.700L12 3l2.700 2.700M9.300 18.300L12 21l2.700-2.700M5.700 9.300L3 12l2.700 2.700M18.300 9.300L21 12l-2.700 2.700')),
  select: svg('<rect x="3.500" y="3.500" width="17" height="17" rx="3" fill="none" stroke="currentColor" stroke-width="2.200" stroke-dasharray="4 3"/>' + line('M8 12.200l2.800 2.800L16 9.500')),
  list: svg(line('M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01')),
  plus: svg(line('M12 5.500v13M5.500 12h13')),
  minus: svg(line('M5.500 12h13')),
  // A knobbly brown ball, cut open: the light veins tell it from a stone.
  truffle: svg('<path d="M12 3c2.300-.7 4.600.2 5.700 1.900 2.200.4 3.700 2.300 3.600 4.500 1 1.900.7 4.300-.8 5.700-.2 2.300-2 4-4.300 4.100-1.500 1.500-4 1.900-5.900.9-2.200.5-4.500-.6-5.400-2.600-2-.9-3.100-3.100-2.600-5.200C1.600 10.300 2 7.900 3.700 6.600 4.200 4.500 6.200 3 8.300 3.200 9.500 2.500 10.900 2.400 12 3z" fill="#5a3a24" stroke="#33200f" stroke-width="1.300" stroke-linejoin="round"/><ellipse cx="13" cy="12.600" rx="6" ry="5.300" fill="#c89a68"/><path d="M9 11c1.700.4 2.300-1.300 4-.9 1.500.3 2.200 1.600 3.900 1M8.700 14c1.500-.8 2.700.5 4.300 0 1.500-.5 2.500.6 3.900-.2M12.500 10.200c-.5 1.300.5 2.500 0 3.800" fill="none" stroke="#fff0d6" stroke-width="1.300" stroke-linecap="round"/>'),
  cloud: svg('<path d="M7 19.500a5 5 0 0 1-.7-9.950 6.300 6.300 0 0 1 12-.6A5.300 5.300 0 0 1 17.700 19.500z" fill="currentColor"/>'),
  // The signs of Apple and Google, only for the buttons to sign in, where they have to look like this.
  apple: svg('<path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" fill="currentColor"/>'),
  google: svg('<path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>'),
  flags: svg('<path d="M2 5c6 4 14 4 20 0" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/><path d="M4 6.500l4.500 1.300L5.500 13zM10 8h4.500L12 13.500zM15.700 7.800L20 6.500 18.700 13z" fill="currentColor"/>'),
};

const SPOKEN = new Set(['aria-label', 'title', 'placeholder', 'alt', 'aria-valuetext']);
/** h('p', { class: 'x', onclick }, 'text', node): strings are translated and always become text nodes, never HTML. */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : SPOKEN.has(key) ? tr(value) : value);
  }
  el.append(...children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false).map(tr));
  return el;
}
export const icon = (name, cls = '') => { const s = h('span', { class: `icon ${cls}` }); s.innerHTML = ICONS[name]; return s; };
export const button = (cls, label, onclick, iconName, props) => h('button', { type: 'button', class: `btn ${cls}`, onclick, ...props }, iconName && icon(iconName), h('span', {}, label));
export const iconButton = (cls, label, name, onclick, props) => h('button', { type: 'button', class: `icon-btn ${cls}`, 'aria-label': label, title: label, onclick, ...props }, icon(name));
/** A switch with its words. note: a second, quieter line. run(on) hears of every change. */
export const toggle = (key, words, on, run, note) => h('label', { class: 'switch' },
  h('span', {}, h('b', {}, words), note && h('span', {}, note)), h('input', { type: 'checkbox', role: 'switch', checked: on, 'data-k': key, onchange: e => run(e.currentTarget.checked) }));
/** A button that goes on by itself while it is held down, in larger and larger steps: run(by). */
function held(el, run) {
  let timer = 0, ran = 0;
  const stop = () => clearInterval(timer), again = () => { if (el.disabled || !el.isConnected) return stop(); ran++; run(ran > 40 ? 10 : ran > 15 ? 5 : 1); };
  el.addEventListener('pointerdown', () => { stop(); ran = 0; timer = setTimeout(() => { timer = setInterval(again, 90); }, 350); });
  for (const end of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(end, stop);
  el.addEventListener('click', e => { stop(); if (!ran || !e.detail) run(1); ran = 0; }); // the click that ends a long press counts no more
  return el;
}
/** A number from least to most: one less, typed, one more (both go on while held), or as many as possible. onChange(n) hears of every new number. */
export function stepper(key, label, value, least, most, onChange) {
  const limit = () => {
    // A button that has done all it can gives its focus to one that still works.
    const at = document.activeElement; less.disabled = value <= least; more.disabled = max.disabled = value >= most;
    if (at === less && less.disabled) more.focus(); else if ((at === more || at === max) && at.disabled) less.focus();
  };
  const take = n => { n = clamp(n, least, most); if (n !== value) { value = n; onChange(n); } limit(); };
  const set = n => { take(n); field.value = value; };
  const less = held(iconButton('', 'Fewer', 'minus', null, { 'data-k': `${key}-less` }), by => set(value - by)), more = held(iconButton('', 'More', 'plus', null, { 'data-k': `${key}-more` }), by => set(value + by));
  const max = h('button', { type: 'button', class: 'stepper-max', title: 'As many as possible', 'data-k': `${key}-max`, onclick: () => set(most) }, 'Max');
  const field = h('input', { type: 'text', inputmode: 'numeric', enterkeyhint: 'done', autocomplete: 'off', 'aria-label': label, 'data-k': `${key}-count`, value, disabled: most <= least,
    onfocus: () => field.select(), onblur: () => { field.value = value; },
    oninput: () => { // an empty field, or a number too small, may still become a good one
      const typed = field.value.replace(/\D/g, ''), n = Number(typed);
      field.value = n > most ? most : typed;
      if (typed) take(n);
    },
    onkeydown: e => { const by = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (by) { e.preventDefault(); set(value + by); } else if (e.key === 'Enter') field.blur(); } });
  limit();
  return h('div', { class: 'stepper', role: 'group', 'aria-label': label }, less, field, more, max);
}
let lists = 0;
/**
 * A choice of one from a list that opens on a tap, in the look of the game. options: [{ id, name }]. props go on the button.
 * Returns { el, value }: setting the value tells nobody, choosing calls onChoose(id).
 */
export function dropdown(label, options, value, onChoose, props) {
  const id = `list-${++lists}`, words = h('span'), items = options.map(o => h('li', { role: 'option', id: `${id}-${o.id}`, tabindex: -1, onclick: () => choose(o.id) }, icon('check'), h('span', {}, o.name)));
  const list = h('ul', { class: 'dropdown-list', role: 'listbox', id, popover: 'auto', 'aria-label': label, onkeydown: keys }, items);
  const face = h('button', { type: 'button', class: 'dropdown', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', popovertarget: id, onkeydown: e => { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); list.showPopover(); } }, ...props }, words, icon('arrow'));
  const show = () => {
    const at = options.findIndex(o => o.id === value);
    setText(words, options[at]?.name ?? ''); face.setAttribute('aria-label', `${tr(label)}: ${words.textContent}`);
    items.forEach((el, i) => el.setAttribute('aria-selected', String(i === at)));
  };
  function choose(next) { list.hidePopover(); if (next === value) return; value = next; show(); onChoose(next); }
  let typed = '', typedAt = 0;
  function keys(e) {
    const at = items.indexOf(document.activeElement), to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
    if (e.key === 'Tab') return list.hidePopover();
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return list.hidePopover(); } // only the list, not the page around it
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return items[at]?.click(); }
    if (to !== undefined) { e.preventDefault(); return items[clamp(to, 0, items.length - 1)].focus(); }
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    typed = e.timeStamp - typedAt < 700 ? typed + e.key : e.key; typedAt = e.timeStamp;
    items.find(el => plain(el.textContent).startsWith(plain(typed)))?.focus();
  }
  // Below the button, or above it where there is more room. It closes when what is under it moves.
  const close = e => { if (!list.contains(e.target)) list.hidePopover(); };
  // A tap beside the list only closes it: it must not reach what lies there.
  const aside = e => {
    if (list.contains(e.target) || face.contains(e.target)) return;
    const swallow = c => { c.preventDefault(); c.stopPropagation(); };
    addEventListener('click', swallow, { capture: true, once: true }); setTimeout(() => removeEventListener('click', swallow, true), 500);
  };
  list.addEventListener('toggle', e => {
    const open = e.newState === 'open';
    face.setAttribute('aria-expanded', String(open));
    for (const type of ['scroll', 'resize']) (open ? addEventListener : removeEventListener)(type, close, true);
    (open ? addEventListener : removeEventListener)('pointerdown', aside, true);
    if (!open) return;
    const r = face.getBoundingClientRect(), below = innerHeight - r.bottom - 14, above = r.top - 14, up = below < Math.min(list.scrollHeight, 220) && above > below;
    list.style.cssText = `min-width:${r.width}px;left:${clamp(r.left, 8, Math.max(8, innerWidth - list.offsetWidth - 8))}px;max-height:${up ? above : below}px;${up ? `bottom:${innerHeight - r.top + 6}px` : `top:${r.bottom + 6}px`}`;
    (items.find(el => el.getAttribute('aria-selected') === 'true') ?? items[0]).focus({ preventScroll: true });
  });
  show();
  return { el: h('div', { class: 'dropdown-box' }, face, list), get value() { return value; }, set value(next) { if (next !== value) { value = next; show(); } } };
}
export const setText = (el, words) => { const text = tr(words); if (el.textContent !== text) el.textContent = text; };
/** Words as the search compares them: small letters, no accents, no signs. */
export const plain = words => words.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ł', 'l').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export const cash = n => (n < 0 ? '−' : '') + '$' + num(n);
export const sign = n => (n < 0 ? '−' : '+');
export const tone = n => (n < 0 ? 'loss' : n > 0 ? 'gain' : '');
export const people = n => `${n} ${n === 1 ? 'person' : 'people'}`;
export const days = n => `${n} ${n === 1 ? 'day' : 'days'}`;
// Whole percents, rounded down like the rules do, but never "0%" while there is love left.
export const lovePercent = love => (love > 0 ? Math.max(1, Math.floor(love)) : 0);

export const NOUNS = {
  House: ['a house', 'houses'], Sawmill: ['a sawmill', 'sawmills'], Tree: ['a tree', 'trees'], Well: ['a well', 'wells'], Mill: ['a mill', 'mills'],
  Wheat: ['a wheat field', 'wheat fields'], Pond: ['a pond', 'ponds'], Road: ['a piece of road', 'pieces of road'], Granary: ['a granary', 'granaries'],
  Conifer: ['a conifer', 'conifers'], Library: ['a library', 'libraries'], Church: ['a church', 'churches'],
  Nursery: ['a nursery', 'nurseries'], Farm: ['a farm', 'farms'], Apiary: ['an apiary', 'apiaries'], Fishery: ['a fishery', 'fisheries'], Harbour: ['a harbour', 'harbours'], Lighthouse: ['a lighthouse', 'lighthouses'], Station: ['a weather station', 'weather stations'],
  Landing: ['a landing', 'landings'], Market: ['a market', 'markets'], Bank: ['a bank', 'banks'], Inn: ['an inn', 'inns'], Vineyard: ['a vineyard', 'vineyards'], Quarry: ['a quarry', 'quarries'], Pearlery: ['a pearlery', 'pearleries'],
  Cherry: ['a cherry tree', 'cherry trees'], Walnut: ['a walnut tree', 'walnut trees'], Clover: ['a patch of clover', 'patches of clover'], Wildflowers: ['a patch of wildflowers', 'patches of wildflowers'], Heather: ['a patch of heather', 'patches of heather'],
  PavedRoad: ['a piece of paved road', 'pieces of paved road'], CartRoad: ['a piece of cart road', 'pieces of cart road'],
  Pasture: ['a pasture', 'pastures'], Carpenter: ['a carpenter', 'carpenters'], Weaver: ['a weaver', 'weavers'], ShepherdHut: ['a shepherd hut', 'shepherd huts'], Stable: ['a stable', 'stables'],
  Gallery: ['a gallery', 'galleries'], Cathedral: ['a cathedral', 'cathedrals'], Colosseum: ['a colosseum', 'colosseums'],
  Canal: ['a canal', 'canals'], Sprinkler: ['a sprinkler', 'sprinklers'], Barracks: ['barracks', 'barracks'], Watchtower: ['a watchtower', 'watchtowers'], Wall: ['a piece of wall', 'pieces of wall'], Plaza: ['a plaza', 'plazas'], GreatOak: ['a great oak', 'great oaks'], Guildhall: ['a guildhall', 'guildhalls'],
  Bathhouse: ['a bathhouse', 'bathhouses'], TeaGarden: ['a tea garden', 'tea gardens'], HotSpring: ['a hot spring', 'hot springs'], BotanicalGarden: ['a botanical garden', 'botanical gardens'],
  Treehouse: ['a treehouse', 'treehouses'], InstrumentMaker: ['an instrument maker', 'instrument makers'], AncientTree: ['an ancient tree', 'ancient trees'], GreatTreehouse: ['a great treehouse', 'great treehouses'],
  Glassworks: ['a glassworks', 'glassworks'], Forge: ['a forge', 'forges'], DigSite: ['a dig site', 'dig sites'], Museum: ['a museum', 'museums'], Crater: ['a crater', 'craters'], OldWall: ['an old wall', 'old walls'],
  StormPalace: ['a storm palace', 'storm palaces'],
  IceCellar: ['an ice cellar', 'ice cellars'], SledgeRun: ['a sledge run', 'sledge runs'], IcePalace: ['an ice palace', 'ice palaces'],
};
/** The better roads, worst first: only to be built. What then stands there is a Road of a higher level. */
export const BETTER_ROADS = Object.keys(TYPES).filter(t => TYPES[t].lays).sort((a, b) => TYPES[a].lays - TYPES[b].lays);
/** The name of a type, or of a figure as it stands on the map. */
export const nameOf = what => labelOf(typeof what === 'string' ? what : kindOf(what));
export const nounOf = (type, many) => NOUNS[type]?.[many ? 1 : 0] ?? (many ? `${nameOf(type)}s` : `a ${nameOf(type)}`).toLowerCase();
export const ownedOf = (game, type) => game.figures.filter(f => kindOf(f) === type).length;
export const mayFight = game => DIFFICULTIES[game.difficulty].raids;
/** Whether the player may know about a type. What only the open sea has stays a secret until there is an island for it. */
export const allowed = (game, type) => game.bans?.includes(type) ? false : isSea(type) || TYPES[type].mega ? game.unlocked(type) : !TYPES[type].military || mayFight(game);
export const reachOf = f => TYPES[f.type].reach?.(f) ?? 0;
export const FAR = { road: 'Along its roads', land: 'All over its island', canal: 'Along canals too' };
export const tiles = n => `${n} ${n === 1 ? 'tile' : 'tiles'}`;
export const percent = n => Math.floor(n * 100) + '%';
export const wishText = w => w.kind === 'build' ? tx`Build ${(w.count ?? 1) > 1 ? `${w.count} ${nounOf(w.type, true)}` : nounOf(w.type)}`
  : w.kind === 'grow' ? tx`Grow to ${w.target} people` : tx`Raise love to ${w.target}%`;
export const rewardParts = w => [w.money > 0 && ['coin', `+${cash(w.money)}`], w.love > 0 && ['heart', `+${w.love}%`]].filter(Boolean)
  .map(([i, text]) => h('span', { class: 'reward' }, icon(i), text));
export const rankFor = type => RANKS.find(r => r.unlocks.includes(type));
export const unlockText = type => TYPES[type].land ? tx`Settle ${placesFor(type)[0]}` : tx`At ${rankFor(type)?.name}`;
export const maxLevel = type => TYPES[type].cost.length;
