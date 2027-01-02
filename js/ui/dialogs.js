// Dialogs, and how the Back button of the browser or phone takes away what was opened last.
import { button, h, iconButton } from './dom.js';

/** Dialogs, and the way back out of them. */
export function addDialogs(ui) {
  const { root } = ui;
  const drop = box => { const had = box.contains(document.activeElement); box.remove(); layout(); if (had && !ui.actions.hidden) ui.buildButton?.focus({ preventScroll: true }); };
  const layout = () => { const bar = !!ui.placing; ui.actions.hidden = bar; root.classList.toggle('has-panel', bar); root.classList.toggle('has-menu', !!ui.menu); if (bar || ui.menu) ui.openBoard(false); ui.watch.hide(bar || isModal()); };

  // ---------- dialogs ----------
  const dialogs = new Set();
  /** Opens a modal. actions: [{ label, cls, icon, run, focus, disabled }]; every action closes first, then runs. onBack: does something else than closing on Escape and Back. */
  function openDialog({ title: heading, cls = '', body, actions: list = [], onDismiss, onBack, dismissible = true }) {
    const id = `dialog-${openDialog.n = (openDialog.n ?? 0) + 1}`;
    let acted = false;
    const close = run => { acted = true; dialogs.delete(dialog); dialog.close(); layout(); keepBack(); run?.(); };
    const buttons = list.map(a => button(a.cls ?? 'btn-wood', a.label, () => close(a.run), a.icon, { disabled: a.disabled, autofocus: a.focus }));
    const dialog = h('dialog', { class: `dialog board ${cls}`, 'aria-labelledby': id },
      dismissible && iconButton('dialog-close', 'Close', 'close', () => close(onDismiss)),
      h('div', { class: 'paper dialog-paper' },
        h('h2', { id, tabindex: -1 }, heading), body, buttons.length > 0 && h('div', { class: 'dialog-actions' }, buttons)));
    if (dismissible) {
      let downOutside = false;
      dialog.addEventListener('pointerdown', e => { downOutside = e.target === dialog && outside(dialog, e); });
      dialog.addEventListener('click', e => { if (downOutside && e.target === dialog && outside(dialog, e)) close(onDismiss); });
    } else {
      dialog.setAttribute('closedby', 'none');
      dialog.addEventListener('cancel', e => e.preventDefault());
    }
    if (onBack) { // the browser would shut the whole dialog
      dialog.setAttribute('closedby', 'none');
      dialog.addEventListener('cancel', e => { if (e.target === dialog) { e.preventDefault(); onBack(); } });
    }
    dialog.addEventListener('close', () => {
      // Browsers may force a dialog shut on a second Escape; one that needs an answer comes back.
      if (!acted && !dismissible) return dialog.showModal();
      dialogs.delete(dialog); dialog.remove();
      if (!acted) onDismiss?.();
      layout(); keepBack(); ui.pumpToasts();
    });
    dialog.shut = () => close();
    dialog.back = onBack ?? (dismissible ? () => close(onDismiss) : null);
    dialogs.add(dialog); root.append(dialog); dialog.showModal(); layout(); keepBack();
    if (!list.some(a => a.focus && !a.disabled)) dialog.querySelector('h2').focus();
    dialog.querySelector('.paper').scrollTop = 0;
    return dialog;
  }
  const outside = (dialog, e) => { const r = dialog.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  const isModal = () => dialogs.size > 0 || !!ui.title;

  // The Back button of the browser or phone takes away what was opened last. For that the history holds one step for every dialog and every page of a panel.
  const depth = () => [...dialogs].reduce((n, d) => n + (d === ui.panel?.dialog ? ui.panel.depth : 1), 0);
  let steps = history.state?.step ?? 0, queued = false, leaving = false; // steps: how many the history holds; after a refresh some may be left over
  function keepBack() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { // one dialog often closes just before the next one opens
      queued = false;
      if (leaving) return;
      const wanted = depth();
      try { while (steps < wanted) history.pushState({ step: ++steps }, ''); } catch { /* some browsers allow only so many in a minute */ }
      if (steps > wanted) { leaving = true; history.go(wanted - steps); }
    });
  }
  /** Runs something once the history has caught up with closed dialogs: a step back on its way would stop the page from loading anew. */
  const afterBack = (run, tries = 50) => queued || leaving && tries ? setTimeout(() => afterBack(run, tries - 1), 20) : run();
  addEventListener('popstate', e => {
    steps = e.state?.step ?? 0;
    if (!leaving) while (depth() > steps) {
      const open = [...dialogs], { back } = open.at(-1); if (!back) break; back();
      if (dialogs.size && !open.includes([...dialogs].at(-1))) break; // it led to the page before, and that is one step
    }
    leaving = false; keepBack();
  });
  keepBack();
  Object.assign(ui, { drop, layout, dialogs, openDialog, isModal, keepBack, afterBack });
}
