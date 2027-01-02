// A browser may keep an old index.html, most of all in a tab it brings back, while the game itself is always new (see the end of index.html).
// The old page does not ask for style sheets that came later, so they are added here. Asking also renews the page that is kept.
const SHEETS = 'link[rel=stylesheet]:not([crossorigin])', linked = page => [...page.querySelectorAll(SHEETS)].map(l => l.getAttribute('href'));

export async function completeStyles() {
  const answer = await fetch(new URL('.', document.baseURI), { cache: 'no-cache' });
  if (!answer.ok) return;
  const now = linked(new DOMParser().parseFromString(await answer.text(), 'text/html')), here = new Set(linked(document));
  for (const href of now) if (!here.has(href)) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href }));
}
