// Panels: dialogs that stay open while orders are given, with pages, tabs and a way back.
import { button, h, icon, iconButton, setText } from './dom.js';

/** Panels: dialogs that stay open while orders are given. */
export function addPanels(ui) {
  const { openDialog, keepBack } = ui;
  // ---------- panels: dialogs that stay open while orders are given ----------
  ui.panel = null;
  const flat = nodes => [nodes].flat(Infinity).filter(n => n !== null && n !== undefined && n !== false && n !== '');
  /** A row of tabs with the usual keys. items: [{ id, label }]. */
  function tabList(label, items, controls, onSelect) {
    const tabs = items.map(t => h('button', { type: 'button', role: 'tab', class: 'tab', 'aria-controls': controls, onclick: () => select(t.id) }, t.label));
    const select = id => {
      const now = Math.max(0, items.findIndex(t => t.id === id));
      tabs.forEach((b, i) => { b.setAttribute('aria-selected', String(i === now)); b.tabIndex = i === now ? 0 : -1; });
      // Only sideways: scrollIntoView could move the page.
      const b = tabs[now]; if (b.offsetWidth) box.scrollLeft = b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2;
      onSelect(items[now].id);
    };
    const box = h('div', { class: 'tabs', role: 'tablist', 'aria-label': label, onkeydown: e => {
      const now = tabs.indexOf(document.activeElement), to = { ArrowRight: now + 1, ArrowLeft: now - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (now < 0 || to === undefined) return;
      const i = (to + tabs.length) % tabs.length; tabs[i].focus(); select(items[i].id); e.preventDefault();
    } }, tabs);
    return { box, tabs, select };
  }
  /**
   * pages: { id: { title, back, render(game, nav, param) } }; back is the page above it. A panel with a single page only gives render.
   * Instead of render a page may have tabs(game, nav, param): [{ id, label, calls, render() }]. One tab alone is drawn without a row of tabs. tab: the one to start with.
   * Every page has an arrow back to the one before. render runs again after every change, and focus and scrolling stay where they were. Buttons are recognised by data-k.
   */
  function openPanel({ title, cls = '', render, pages = { home: { title, render } }, start = 'home', param, tab }) {
    ui.panel?.dialog.shut();
    const content = h('div', { class: 'dialog-body', id: 'panel-page' }), said = h('p', { class: 'panel-said', role: 'status', hidden: true });
    let saidTimer = 0;
    const say = text => { clearTimeout(saidTimer); setText(said, text); said.hidden = !text; if (text) saidTimer = setTimeout(() => say(''), 4000 + text.length * 60); };
    const trail = []; // the open page and those behind it, with where they were left
    for (let id = start; id; id = pages[id].back) trail.unshift({ id, param });
    trail.at(-1).tab = tab;
    let strip = null, shape = ''; // the row of tabs, and what it was made for: it is only made anew when the tabs change, so that it keeps its focus
    const pick = id => { const at = trail.at(-1); if (at.tab === id) return; at.tab = id; say(''); draw(); paper.scrollTop = 0; };
    /** The row of tabs of a page; gives the tab that is open. */
    const drawTabs = (at, title) => {
      const tabs = flat(pages[at.id].tabs(ui.lastGame, nav, at.param)), open = tabs.find(t => t.id === at.tab) ?? tabs[0], now = JSON.stringify([at.id, at.param, tabs.map(t => [t.id, t.label])]);
      at.tab = open?.id;
      if (now !== shape) { strip?.box.remove(); strip = tabs.length > 1 ? tabList(title, tabs, content.id, pick) : null; if (strip) head.append(strip.box); shape = now; }
      strip?.tabs.forEach((b, i) => b.classList.toggle('calls', Boolean(tabs[i].calls)));
      strip?.select(at.tab);
      return open;
    };
    const draw = () => {
      const at = trail.at(-1), { id, param } = at, page = pages[id];
      setText(heading, typeof page.title === 'function' ? page.title(param) : page.title);
      arrow.hidden = trail.length < 2;
      const open = page.tabs ? drawTabs(at, heading.textContent) : null;
      if (!page.tabs) { strip?.box.remove(); strip = null; shape = ''; }
      strip ? content.setAttribute('role', 'tabpanel') : content.removeAttribute('role');
      content.replaceChildren(...flat(page.tabs ? open?.render() : page.render(ui.lastGame, nav, param)));
    };
    const keyed = key => key && content.querySelector(`[data-k="${CSS.escape(key)}"]`);
    const update = () => {
      const scroll = paper.scrollTop, focused = content.contains(document.activeElement) ? document.activeElement : null, key = focused?.dataset.k;
      draw(); paper.scrollTop = scroll;
      if (!focused) return;
      let to = keyed(key);
      if (to?.disabled) to = to.parentElement.querySelector('button:not(:disabled)');
      (to || heading).focus({ preventScroll: true });
    };
    const go = (id, param) => {
      Object.assign(trail.at(-1), { scroll: paper.scrollTop, key: content.contains(document.activeElement) && document.activeElement.dataset.k });
      trail.push({ id, param }); say(''); draw(); paper.scrollTop = 0; heading.focus({ preventScroll: true }); keepBack();
    };
    const back = () => {
      if (trail.length < 2) return self.dialog.shut();
      const left = trail.pop(), { scroll = 0, key = `go-${left.id}-${left.param ?? ''}` } = trail.at(-1);
      say(''); draw(); paper.scrollTop = scroll; (keyed(key) || heading).focus({ preventScroll: true }); keepBack();
    };
    const nav = { go, back, update, say };
    const self = { update, say, back, get depth() { return trail.length; }, dialog: openDialog({ title: title ?? '', cls: `dialog-panel ${Object.keys(pages).length > 1 || pages.home?.tabs ? 'paged' : ''} ${cls}`, body: content, onBack: back }) };
    const heading = self.dialog.querySelector('h2'), paper = self.dialog.querySelector('.paper'), arrow = iconButton('panel-back', 'Go back', 'arrow', back);
    const head = h('div', { class: 'panel-head' }, arrow); heading.before(head); head.append(heading); self.dialog.append(said);
    self.dialog.addEventListener('close', () => { clearTimeout(saidTimer); if (ui.panel === self) ui.panel = null; });
    ui.panel = self;
    draw(); heading.focus();
  }
  /** The way to another page: an icon, its name and the one thing worth knowing now. */
  const pageLink = (nav, id, param, { mark, name, fact, bad, calls }) => h('li', {}, h('button', { type: 'button', class: `page-link ${calls ? 'calls' : ''}`, 'data-k': `go-${id}-${param ?? ''}`, onclick: e => { e.currentTarget.focus(); nav.go(id, param); } },
    h('span', { class: 'page-mark' }, mark), h('span', { class: 'page-words' }, h('b', {}, name), h('span', { class: bad ? 'loss' : '' }, fact)), icon('arrow', 'page-arrow')));
  /** Runs an order and shows what it changed. */
  const order = run => () => { run(); ui.panel?.update(); };
  const orderButton = (key, label, run, { disabled, cls = 'btn-wood', icon: i, title: hint } = {}) => button(`btn-small ${cls}`, label, order(run), i, { disabled, 'data-k': key, title: hint });
  Object.assign(ui, { flat, tabList, openPanel, pageLink, order, orderButton });
}
