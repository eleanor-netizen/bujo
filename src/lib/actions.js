// Everything you can do to an entry, in one place.
// Keyboard shortcuts, buttons and the quick-add box all call these, so
// they always behave the same way. Each one can be undone.

import { addEntry, updateEntry, setState, setType, deleteEntry, moveForward, newId, dayWhere, isDayWhere, dateOfWhere } from './db.js';
import { addDays, shortLabel } from './dates.js';
import { withUndo } from './undo.svelte.js';
import { showToast } from './toast.svelte.js';

const short = (text) => (text.length > 28 ? text.slice(0, 27) + '…' : text);

export async function add(fields, { label = null } = {}) {
  const id = newId();
  await withUndo(label || `Added “${short(fields.text)}”`, [id], () => addEntry({ ...fields, id }), { silent: !label });
  return id;
}

export function editText(entry, text) {
  const clean = text.trim();
  if (!clean || clean === entry.text) return;
  return withUndo('Edited', [entry.id], () => updateEntry(entry.id, { text: clean }, 'edited'), { silent: true });
}

/** Tick a task done, or untick it. */
export function toggleDone(entry) {
  if (entry.type !== 'task') return;
  if (entry.state === 'migrated' || entry.state === 'scheduled') {
    showToast('This task has already moved on');
    return;
  }
  const next = entry.state === 'done' ? 'open' : 'done';
  return withUndo(next === 'done' ? 'Done' : 'Reopened', [entry.id], () => setState(entry.id, next), { silent: true });
}

/** Cancel a task (strike it through), or bring it back. */
export function toggleCancel(entry) {
  if (entry.type !== 'task' || entry.state === 'migrated' || entry.state === 'scheduled') return;
  const next = entry.state === 'cancelled' ? 'open' : 'cancelled';
  return withUndo(next === 'cancelled' ? `Cancelled “${short(entry.text)}”` : 'Restored', [entry.id], () => setState(entry.id, next));
}

/**
 * Migrate (">") an open task forward by a day.
 * A task from an earlier day comes to today; a task already on today
 * (or later) goes to the day after.
 */
export function migrate(entry, today) {
  if (entry.type !== 'task' || entry.state !== 'open') return;
  const from = isDayWhere(entry.where) ? dateOfWhere(entry.where) : today;
  const target = from < today ? today : addDays(from, 1);
  const copyId = newId();
  const label = target === today ? 'today' : shortLabel(target);
  return withUndo(`Migrated to ${label}`, [entry.id, copyId], () => moveForward(entry.id, dayWhere(target), 'migrated', copyId));
}

/** Schedule ("<") an open task to a chosen day. */
export function schedule(entry, dateKey) {
  if (entry.type !== 'task' || entry.state !== 'open' || !dateKey) return;
  const copyId = newId();
  return withUndo(`Scheduled for ${shortLabel(dateKey)}`, [entry.id, copyId], () => moveForward(entry.id, dayWhere(dateKey), 'scheduled', copyId));
}

export function remove(entry) {
  return withUndo(`Deleted “${short(entry.text)}”`, [entry.id], () => deleteEntry(entry.id));
}

/** Make an entry a task, event or note. */
export function changeType(entry, type) {
  if (entry.type === type) return;
  if (entry.type === 'task' && entry.state !== 'open') {
    showToast('Only open tasks can change type');
    return;
  }
  return withUndo('Changed type', [entry.id], () => setType(entry.id, type), { silent: true });
}

export function togglePriority(entry) {
  return withUndo('Priority', [entry.id], () => updateEntry(entry.id, { priority: !entry.priority }), { silent: true });
}

export function toggleIdea(entry) {
  return withUndo('Idea', [entry.id], () => updateEntry(entry.id, { idea: !entry.idea }), { silent: true });
}
