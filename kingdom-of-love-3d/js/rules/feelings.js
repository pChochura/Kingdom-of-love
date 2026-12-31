// What people need and enjoy, and what they say about it. All of it is true: every line follows from what the rules say about their home, their work and their town, and nothing of it changes a number.
import { COMFORTS, TYPES, labelOf } from './kingdom.js';
import { residentsOf } from './residents.js';
import { tx } from '../language/lang.js';

// No line tells whether a woman or a man says it: some languages would have to.
const LINES = {
  cold: ['Is there any timber left?', 'My fingers are freezing.', 'We sleep under all our blankets.', 'The stove is out again.'],
  Food: ['No bread again today.', 'The larder is empty.', 'My stomach is rumbling.', 'What are we having for dinner? Soup again?'],
  Comfort: ['We could do with a new chair.', 'My coat is full of holes.', 'The roof needs a few new planks.'],
  Luxury: ['A bit of honey would be nice.', 'Is there anything sweet left?', 'A glass of wine, just once!'],
  noise: { Sawmill: ['The sawmill starts so early.', 'Those saws never rest.', 'I cannot hear the birds for the saws.'], Mill: ['The mill rattles all night.', 'Even my cups shake with the mill.', 'That mill is so loud.'], '': ['It is so loud here.', 'Nobody can sleep with this noise.', 'What was that? I cannot hear you.'] },
  green: ['A tree by my door would be lovely.', 'There is so little green here.', 'I miss the shade of a tree.', 'A pond nearby, that would be something.'],
  fading: ['People used to smile more here.', 'It is getting crowded.', 'So many new faces, and so few trees.'],
  hands: ['We could use more hands here.', 'There is too much work for so few.', 'Do you know anyone who needs a job?'],
  idle: ['I have time. Need any help?', 'Is there any work for me?', 'Another day without a job.'],

  festival: ['What a party!', 'Come and dance!', 'I could dance all night!'],
  goods: { Flour: ['Fresh bread!', 'Do you smell the bakery?'], Fish: ['Fish for dinner today!', 'The catch is good today.'], Cheese: ['Try this cheese!'], Timber: ['The stove is nice and warm.'], Cloth: ['How do you like my new coat?'], Furniture: ['We have new chairs!', 'Come and see our new table.'], Honey: ['Honey on bread, what a morning.'], Wine: ['A toast to our town!'], Pearls: ['Look at my pearls!'], Truffles: ['Truffles for dinner!'] },
  leafy: ['It is so green around my house.', 'The birds sing by my window.', 'I love the view from home.', 'I read under my tree in the evening.'],
  cosy: ['Snow outside, warm inside.', 'Come in and warm up!'],
  work: { Sawmill: ['It smells of fresh wood here.'], Mill: ['The sails turn so nicely today.'], Farm: ['The pigs are in a good mood.', 'I love the smell of hay.'], Fishery: ['The nets are full.'], Apiary: ['The bees are busy today.'], Weaver: ['Wait until you see the new colours.'], Harbour: ['A ship on the horizon!'], Library: ['Quiet, please. And welcome!'], Inn: ['The kitchen is open!'], Vineyard: ['These grapes will make a fine wine.'], '': ['A good day at work.', 'We are a good team.', 'I like my work.'] },
  church: ['See you at church tonight?', 'I love how the bells sound.', 'I will light a candle later.'],
  inn: ['Meet me at the inn later!', 'The inn has a new song.'],
  library: ['I have such a good book at home.', 'I am off to the library later.'],
  play: ['Tag, you are it!', 'You cannot catch me!', 'Look how high I can jump!', 'One more game, please!'],
  chores: { water: ['The plants were so thirsty.', 'A little water works wonders.'], tend: ['This one will be fine again.'], harvest: ['What a harvest!'], haul: ['Careful, heavy!'], repair: ['Good as new!'] },
  spring: ['Spring is here at last!', 'Everything is in bloom.'], summer: ['What a lovely warm day.', 'Let us sit outside tonight.'], autumn: ['Look at the colours of the leaves!', 'It smells of rain and apples.'], winter: ['Did you see the snow?', 'Snowball fight, anyone?'],
};
const groupBy = (list, of) => { const out = new Map(); for (const p of list) (out.get(of(p)) ?? out.set(of(p), []).get(of(p))).push(p); return out; };
const SOON = 15; // days until love runs out
const VISITED = { Church: 'church', Inn: 'inn', Library: 'library' };

/**
 * What goes through people's heads now, needs first and of them the worst: [{ id, need, keep, icon, people, lines, help, figure }]. people: residents who feel it, never none.
 * keep: it costs love day after day and somebody can do something about it. help: what that is. figure: what it is about.
 * Nobody names a need in a rescue that is still going on, for that would give the answer away.
 */
export function feelingsOf(kingdom, { joysOnly = kingdom.quiet, residents = residentsOf(kingdom) } = {}) {
  return kingdom.batch(() => {
    const out = [], homes = groupBy(residents, p => p.home), at = (list, key) => list[key] ?? list[''] ?? [];
    const living = figures => figures.flatMap(f => homes.get(f) ?? []), grown = residents.filter(p => !p.child);
    const say = (id, need, icon, people, lines, more) => { if (people.length && lines?.length) out.push({ id, need, keep: false, icon, people, lines, help: '', ...more }); };
    const rows = [...homes.keys()].map(f => ({ f, ...kingdom.beside(f) })), houses = rows.filter(r => r.f.type === 'House'), { comforts } = kingdom;

    if (!joysOnly) {
      say('cold', true, 'winter', living([...kingdom.coldHomes]), LINES.cold, { keep: true, help: 'Timber keeps homes warm. Build a sawmill beside trees, or buy some.' });
      comforts.forEach(({ id, name, share }, i) => { if (share < 1) say(id, true, 'crate', grown.slice(Math.floor(grown.length * share)), LINES[name], { keep: id === 'food' && share < 0.5, help: tx`${name}: enough for ${Math.floor(share * 100)}% of the people. It takes more of this: ${(kingdom.bars?.find(b => b.id === id)?.parts.filter(p => p.state === 'on' && p.have < p.need).map(p => p.good) ?? COMFORTS[i].goods).map(g => g.toLowerCase()).join(', ')}.` }); });
      const loud = groupBy(houses.filter(r => r.noise.length), r => r.noise[0]);
      const [[worst] = []] = [...loud].sort((a, b) => b[1].length - a[1].length);
      for (const [o, near] of loud) say(`noise ${o.x},${o.y}`, true, 'alert', living(near.map(r => r.f)), at(LINES.noise, o.type), { keep: o === worst, figure: o, help: tx`${labelOf(o.type)}: too close to homes. Move it or the house. A church with bells drowns out the noise, and a house of level 7 has thick walls.` });
      if (kingdom.loveDrift < 0 && kingdom.love / -kingdom.loveDrift < SOON) say('fading', true, 'broken', grown, LINES.fading, { help: 'Love is falling: more people cost more of it. Plant trees, or hold off on houses.' });
      say('hands', true, 'people', residents.filter(p => p.work && kingdom.slowed(p.work)), LINES.hands, { help: 'Build or raise houses, so that every job is filled.' });
      say('green', true, 'leaf', living(houses.filter(r => !r.green.length).map(r => r.f)), LINES.green, { help: 'A tree, a pond or a house with a garden beside a home brings love.' });
      say('idle', true, 'hands', residents.filter(p => !p.work && !p.chore && !p.child), LINES.idle, { help: 'More people than jobs. New workplaces give them something to do.' });
    }

    if (kingdom.festival) say('festival', false, 'flags', residents, LINES.festival);
    for (const { share, goods } of comforts) if (share >= 1) for (const good of Object.keys(goods)) say(`good ${good}`, false, 'crate', grown, LINES.goods[good]);
    say('leafy', false, 'leaf', living(houses.filter(r => r.green.length && !r.noise.length).map(r => r.f)), LINES.leafy);
    say('cosy', false, 'home', living([...homes.keys()].filter(f => kingdom.isCosy(f))), LINES.cosy);
    const teams = groupBy(residents.filter(p => p.work && !kingdom.slowed(p.work) && (!TYPES[p.work.type].good || kingdom.unitsOf(p.work))), p => p.work.type);
    for (const [type, people] of teams) say(`work ${type}`, false, 'heart', people, at(LINES.work, type));
    for (const [type, key] of Object.entries(VISITED)) if (kingdom.figures.some(f => f.type === type)) say(key, false, key === 'library' ? 'book' : 'heart', grown, LINES[key]);
    say('play', false, 'star', residents.filter(p => p.child), LINES.play);
    for (const [kind, people] of groupBy(residents.filter(p => p.chore), p => p.chore.kind)) say(`chore ${kind}`, false, 'hands', people, LINES.chores[kind]);
    const { id } = kingdom.season; say(id, false, id, residents, LINES[id]);
    return out;
  });
}
/** What this person says about a feeling today. It stays the same however often it is asked. */
export const lineOf = ({ lines }, person, day) => lines[Math.abs(person.nr * 3 + person.home.x + person.home.y + day) % lines.length];
