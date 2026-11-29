// Undo.
//
// Before any change we might want to take back, we take a snapshot of the
// entries it will touch. "Undo" puts those snapshots back (and removes any
// entry that didn't exist before, such as a migration's new copy).
//
// The undo history lives only in this tab's memory and is forgotten when
// you close the tab; your journal itself is always saved.

import { db } from './db.js';
import { showToast } from './toast.svelte.js';

const stack = []; // newest last
const LIMIT = 50;

/**
 * Run `change` so that it can be undone.
 * `ids` = every entry id the change may create, modify or delete.
 * `label` is shown in the little message at the bottom of the screen.
 * `silent` skips that message (for small, obvious changes like ticking a
 * task done); the change can still be undone with Cmd/Ctrl+Z.
 */
export async function withUndo(label, ids, change, { silent = false } = {}) {
  const before = await db.entries.bulkGet(ids); // undefined where it doesn't exist yet
  await change();
  stack.push({ label, ids, before });
  if (stack.length > LIMIT) stack.shift();
  if (!silent) showToast(label, { undo: true });
}

/**
 * For changes that aren't just entries (like deleting a whole list):
 * the caller does the change itself and passes a function that reverses it.
 */
export function pushUndo(label, reverse, { silent = false } = {}) {
  stack.push({ label, reverse });
  if (stack.length > LIMIT) stack.shift();
  if (!silent) showToast(label, { undo: true });
}

/** Take back the most recent change. */
export async function undo() {
  const step = stack.pop();
  if (!step) {
    showToast('Nothing to undo');
    return;
  }
  if (step.reverse) {
    await step.reverse();
    showToast(`Undone: ${step.label}`);
    return;
  }
  await db.transaction('rw', db.entries, async () => {
    for (let i = 0; i < step.ids.length; i++) {
      const old = step.before[i];
      if (old) await db.entries.put(old);
      else await db.entries.delete(step.ids[i]);
    }
  });
  showToast(`Undone: ${step.label}`);
}
