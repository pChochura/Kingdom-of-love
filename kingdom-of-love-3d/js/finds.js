// What diggers find on the islands with ruins: twelve things from long ago, each at most once in a kingdom. A save holds their ids, so an id stays what it is for ever.
export const FINDS = [
  { id: 'coin', name: 'A silver coin', text: 'Two faces look at each other on it.' },
  { id: 'ring', name: 'A wedding ring', text: 'Two names are written inside.' },
  { id: 'lamp', name: 'An oil lamp', text: 'Somebody left it burning at the window.' },
  { id: 'comb', name: 'A comb of horn', text: 'With a small heart carved into it.' },
  { id: 'mosaic', name: 'A piece of mosaic', text: 'A dove made of blue stones.' },
  { id: 'jug', name: 'A painted jug', text: 'Dancers go round and round on it.' },
  { id: 'letter', name: 'A letter in clay', text: 'It begins with: My dearest.' },
  { id: 'horse', name: 'A toy horse', text: 'One of its wheels still turns.' },
  { id: 'harp', name: 'A small harp', text: 'The strings are gone, the tune is not.' },
  { id: 'key', name: 'A bronze key', text: 'Nobody has found the door yet.' },
  { id: 'mirror', name: 'A bronze mirror', text: 'Many have smiled into it.' },
  { id: 'crown', name: 'A golden wreath', text: 'Worn on one day only, a wedding day.' },
];
/** Finds as a save holds them, not trusted: ids, each at most once. */
export const goodFinds = list => Array.isArray(list) && new Set(list).size === list.length && list.every(id => FINDS.some(f => f.id === id));
