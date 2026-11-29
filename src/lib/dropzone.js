// A Svelte "action" that makes any element a place you can drop entries onto.
// Used for whole date lines, calendar squares and future-log months, so you
// don't have to aim at the list inside them.
//
//   <div use:dropZone={() => ({ where: 'cal:2026-12-03', siblings: [...] })}>
//
// The function is called at drop time and says which page the entry
// should land on, and what's already there (it goes at the end).
// While something is dragged over it, the element gets the class "drop-over".
// Pass null instead of a function to turn it off (e.g. tracker lists).

import { db } from './db.js';
import { app } from './app.svelte.js';
import * as act from './actions.js';

const DRAG_TYPE = 'application/x-bujo-entry';

export function dropZone(node, getTarget) {
  const isEntryDrag = (e) => e.dataTransfer?.types.includes(DRAG_TYPE);

  function dragover(e) {
    if (!getTarget || !isEntryDrag(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    node.classList.add('drop-over');
  }
  function dragleave(e) {
    if (!node.contains(e.relatedTarget)) node.classList.remove('drop-over');
  }
  async function drop(e) {
    if (!getTarget || !isEntryDrag(e)) return;
    e.preventDefault();
    node.classList.remove('drop-over');
    const entry = await db.entries.get(e.dataTransfer.getData(DRAG_TYPE));
    if (!entry) return;
    const { where, siblings } = await getTarget();
    await act.drop(entry, where, null, siblings, app.today);
  }

  node.addEventListener('dragover', dragover);
  node.addEventListener('dragleave', dragleave);
  node.addEventListener('drop', drop);
  return {
    update(fn) { getTarget = fn; },
    destroy() {
      node.removeEventListener('dragover', dragover);
      node.removeEventListener('dragleave', dragleave);
      node.removeEventListener('drop', drop);
    },
  };
}
