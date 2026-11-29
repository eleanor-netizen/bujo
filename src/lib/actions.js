// Everything you can do to an entry, in one place.
// Keyboard shortcuts, buttons and the quick-add box all call these, so
// they always behave the same way. Each one can be undone.

import { db, makeEntry, addEntry, updateEntry, setState, setType, deleteEntry, moveForward, moveEntry, newId, dayWhere, monthWhere, isDayWhere, dateOfWhere } from './db.js';
import { addDays, addMonths, shortLabel, daysBetween, rangeLabel } from './dates.js';
import { placeLabel } from './places.js';
import { extractRepeat, repeats, isYearly, REPEAT_LABELS } from './spans.js';
import { withUndo } from './undo.svelte.js';
import { showToast } from './toast.svelte.js';

const short = (text) => (text.length > 28 ? text.slice(0, 27) + '…' : text);

export async function add(fields, { label = null } = {}) {
  const id = newId();
  // On the calendar, a repeat word at the end ("… yearly") makes it repeat.
  if (fields.where.startsWith('cal:') && fields.type !== 'task' && !fields.repeat) {
    const r = extractRepeat(fields.text);
    if (r.repeat) {
      fields = { ...fields, text: r.text, repeat: r.repeat };
      label = label || `Added, repeating ${REPEAT_LABELS[r.repeat]}`;
    }
  }
  await withUndo(label || `Added “${short(fields.text)}”`, [id], () => addEntry({ ...fields, id }), { silent: !label });
  return id;
}

/**
 * Save an edit. For calendar entries, `cal` can also carry:
 *   endDate: a day after the start makes it multi-day; empty makes it one day
 *   repeat:  'weekly' | 'monthly' | 'yearly', or '' for no repeat
 */
export function editText(entry, text, cal = undefined) {
  const clean = text.trim();
  const changes = {};
  const notes = [];
  if (clean && clean !== entry.text) changes.text = clean;
  if (cal && cal.inYear !== undefined && entry.where.startsWith('cal:') && !!cal.inYear !== !!entry.inYear) {
    changes.inYear = !!cal.inYear;
    notes.push(cal.inYear ? 'shown in the year grid' : 'hidden from the year grid');
  }
  if (cal && cal.special !== undefined && !!cal.special !== !!entry.special) {
    changes.special = !!cal.special;
    notes.push(cal.special ? 'marked as a special day' : 'no longer a special day');
  }
  if (cal && entry.where.startsWith('cal:')) {
    const start = dateOfWhere(entry.where);
    const end = cal.endDate && cal.endDate > start ? cal.endDate : null;
    if (end !== (entry.endDate ?? null)) {
      changes.endDate = end;
      notes.push(end ? `runs ${rangeLabel(start, end)}` : 'now a single day');
    }
    const repeat = cal.repeat && entry.type !== 'task' ? cal.repeat : null;
    if (repeat !== (entry.repeat ?? null)) {
      changes.repeat = repeat;
      changes.repeatUntil = null;
      notes.push(repeat ? `repeats ${REPEAT_LABELS[repeat]}` : 'no longer repeats');
    }
  }
  if (!Object.keys(changes).length) return;
  const label = notes.length ? notes.join(', ').replace(/^./, (c) => c.toUpperCase()) : 'Edited';
  return withUndo(label, [entry.id], () => updateEntry(entry.id, changes, 'edited'), { silent: !notes.length });
}

/** Delete just one occurrence of a repeating entry; the others stay. */
export function skipOccurrence(entry, occurrenceDate) {
  return withUndo(`Deleted the ${shortLabel(occurrenceDate)} one`, [entry.id], () =>
    updateEntry(entry.id, { skipDates: [...(entry.skipDates || []), occurrenceDate] }, 'skipped one'));
}

/**
 * Delete a repeating entry from one occurrence onward: earlier ones stay.
 * (From its very first date, that's the same as deleting it.)
 */
export function stopRepeating(entry, fromDate) {
  if (fromDate <= dateOfWhere(entry.where)) return remove(entry);
  return withUndo(`Stopped repeating from ${shortLabel(fromDate)}`, [entry.id], () =>
    updateEntry(entry.id, { repeatUntil: addDays(fromDate, -1) }, 'stopped repeating'));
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
 * Migrate (">") an open task forward.
 *   - On a day page: a task from an earlier day comes to today; a task
 *     already on today (or later) goes to the day after.
 *   - On a monthly task list: it goes to the next month (or to this
 *     month, if it's from a month that's already over).
 */
export function migrate(entry, today) {
  if (entry.type !== 'task' || entry.state !== 'open') return;
  let toWhere;
  if (entry.where.startsWith('month:')) {
    const ym = dateOfWhere(entry.where);
    const thisMonth = today.slice(0, 7);
    toWhere = monthWhere(ym < thisMonth ? thisMonth : addMonths(ym, 1));
  } else {
    const from = isDayWhere(entry.where) ? dateOfWhere(entry.where) : today;
    toWhere = dayWhere(from < today ? today : addDays(from, 1));
  }
  const copyId = newId();
  return withUndo(`Migrated to ${placeLabel(toWhere, today)}`, [entry.id, copyId], () => moveForward(entry.id, toWhere, 'migrated', copyId));
}

/**
 * Migrate (">") or schedule ("<") an open task to a particular page, e.g.
 * this month's task list, today, a future date or a future month. Used by
 * the migration session. Silent: the session shows its own progress.
 */
export function moveTaskTo(entry, toWhere, kind /* 'migrated' | 'scheduled' */, today) {
  if (entry.type !== 'task' || entry.state !== 'open') return;
  const copyId = newId();
  return withUndo(`${kind === 'scheduled' ? 'Scheduled for' : 'Migrated to'} ${placeLabel(toWhere, today)}`, [entry.id, copyId],
    () => moveForward(entry.id, toWhere, kind, copyId), { silent: true });
}

/** Drop a task in a migration session: it's cancelled (struck through), not deleted. */
export function dropTask(entry) {
  if (entry.type !== 'task' || entry.state !== 'open') return;
  return withUndo(`Dropped “${short(entry.text)}”`, [entry.id], () => setState(entry.id, 'cancelled'), { silent: true });
}

/**
 * Can this entry be scheduled ("<")? Open tasks anywhere; and in a list
 * (like a brain dump) any line, which becomes a task as it's sent.
 */
export const canSchedule = (entry) =>
  (entry.type === 'task' && entry.state === 'open') || (entry.where.startsWith('list:') && entry.type !== 'task' && entry.type !== 'heading');

/** Schedule ("<") to a chosen day, or a month (`toMonth` = "YYYY-MM") for the future log. */
export function schedule(entry, dateKey, toMonth = null) {
  if (!canSchedule(entry) || (!dateKey && !toMonth)) return;
  const copyId = newId();
  const toWhere = toMonth ? monthWhere(toMonth) : dayWhere(dateKey);
  const label = toMonth ? placeLabel(toWhere, '') : shortLabel(dateKey);
  return withUndo(`Scheduled for ${label}`, [entry.id, copyId], async () => {
    // A note or idea from a list is turned into a task first, then sent.
    if (entry.type !== 'task') await setType(entry.id, 'task');
    await moveForward(entry.id, toWhere, 'scheduled', copyId);
  });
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

/** Choose whether a calendar line shows in the Year view's 12-month grid. */
export function toggleInYear(entry) {
  if (!entry.where.startsWith('cal:')) return;
  return withUndo(entry.inYear ? 'Hidden from the year grid' : 'Shown in the year grid', [entry.id], () =>
    updateEntry(entry.id, { inYear: !entry.inYear }));
}

/** Mark or unmark an entry as a special day (shown in blue). */
export function toggleSpecial(entry) {
  if (isYearly(entry) && !entry.special) {
    showToast('Yearly repeats are always blue');
    return;
  }
  return withUndo(entry.special ? 'No longer a special day' : 'Marked as a special day', [entry.id], () =>
    updateEntry(entry.id, { special: !entry.special }));
}

export function toggleIdea(entry) {
  return withUndo('Idea', [entry.id], () => updateEntry(entry.id, { idea: !entry.idea }), { silent: true });
}

// ─── Meals ───────────────────────────────────────────────────────────────

/**
 * Fill an empty week's meal grid from the week before: each meal is copied
 * to the same day and slot, 7 days later. One undo takes the whole lot back.
 */
export async function copyMealsFromLastWeek(fromEntries) {
  const fresh = fromEntries.map((e) => {
    const date = e.where.slice(5, 15);
    const slot = e.where.slice(16);
    return makeEntry({ type: 'note', text: e.text, where: `meal:${addDays(date, 7)}:${slot}`, order: e.order });
  });
  if (!fresh.length) return;
  await withUndo(`Copied ${fresh.length} meal${fresh.length === 1 ? '' : 's'} from last week`, fresh.map((e) => e.id), () =>
    db.entries.bulkAdd(fresh));
}

// ─── Drag and drop ───────────────────────────────────────────────────────

/** Can this entry be picked up? Migrated/scheduled originals are history, so they stay put. */
// Repeating entries stay put too: dragging one occurrence would move the whole series.
export const canDrag = (entry) => !(entry.type === 'task' && (entry.state === 'migrated' || entry.state === 'scheduled')) && !repeats(entry);

/**
 * Work out an `order` number that puts an entry just before `beforeId`
 * in `siblings` (or at the end if beforeId is null).
 */
function orderFor(siblings, beforeId) {
  if (beforeId) {
    const i = siblings.findIndex((s) => s.id === beforeId);
    if (i !== -1) {
      const after = siblings[i];
      const prev = siblings[i - 1];
      return prev ? (prev.order + after.order) / 2 : after.order - 1000;
    }
  }
  const last = siblings.at(-1);
  return last ? last.order + 1000 : Date.now();
}

/**
 * Drop an entry onto a page.
 *   - Same page: just reorder.
 *   - An open task leaving a day before today: like migrating on paper. The
 *     original is marked ">" (or "<" if it lands on a future day) and a copy
 *     appears where it was dropped.
 *   - Anything else: it simply moves.
 * `siblings` = the entries already on the target page, in order.
 */
export async function drop(entry, toWhere, beforeId, siblings, today) {
  if (!canDrag(entry) || beforeId === entry.id) return;
  const others = siblings.filter((s) => s.id !== entry.id);
  const order = orderFor(others, beforeId);
  const toLabel = placeLabel(toWhere, today);

  if (entry.where === toWhere) {
    return withUndo('Reordered', [entry.id], () => moveEntry(entry.id, toWhere, order, entry.where), { silent: true });
  }

  // A multi-day calendar entry keeps its length when moved to another date,
  // and becomes an ordinary one-day entry if moved off the calendar.
  const extra = {};
  if (entry.endDate) {
    const start = dateOfWhere(entry.where);
    extra.endDate = toWhere.startsWith('cal:') ? addDays(dateOfWhere(toWhere), daysBetween(start, entry.endDate)) : null;
  }

  const fromPastDay = isDayWhere(entry.where) && dateOfWhere(entry.where) < today;
  if (entry.type === 'task' && entry.state === 'open' && fromPastDay) {
    // Landing on a future day, future calendar date or future month counts as scheduling.
    const hasDate = /^(day|cal|month):/.test(toWhere);
    const kind = hasDate && dateOfWhere(toWhere) > today ? 'scheduled' : 'migrated';
    const copyId = newId();
    return withUndo(`${kind === 'scheduled' ? 'Scheduled for' : 'Migrated to'} ${toLabel}`, [entry.id, copyId], () =>
      moveForward(entry.id, toWhere, kind, copyId, order));
  }

  return withUndo(`Moved to ${toLabel}`, [entry.id], () => moveEntry(entry.id, toWhere, order, entry.where, extra));
}
