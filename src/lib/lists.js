// Lists (collections): brain dumps, progress trackers and checklists.
// Brain dumps and checklists live in the Lists tab; trackers in the Trackers tab.
//
// A list's own details (name, template, tracker rows) live in the `lists`
// table. Its lines are ordinary entries whose `where` is "list:<id>", so
// everything that works on a day page (prefixes, keyboard moves, drag,
// search, undo) works in a list too. Tracker squares live in `marks`.

import { db, listWhere } from './db.js';
import { pushUndo } from './undo.svelte.js';

export const TEMPLATES = {
  braindump: { label: 'Brain dump', glyph: '–', blurb: 'A freeform page with no dates. Send any line to a day or month when it needs one.' },
  tracker: { label: 'Progress tracker', glyph: '▦', blurb: 'A grid of things × days of the month. Click a square to fill it in.' },
  plain: { label: 'Checklist' /* stored as 'plain' in saved data */, glyph: '☐', blurb: 'Tick things off: reading list, gift ideas, packing.' },
};

const newListId = () => 'l_' + crypto.randomUUID();
const newRowId = () => 'r_' + crypto.randomUUID();

export async function createList(name, template) {
  const now = Date.now();
  const last = await db.lists.orderBy('order').last();
  const list = {
    id: newListId(),
    name: name.trim() || TEMPLATES[template].label,
    template,
    order: (last?.order ?? 0) + 1000,
    rows: [],
    hideDone: false,
    createdAt: now,
    updatedAt: now,
  };
  await db.lists.add(list);
  return list.id;
}

export function updateList(id, changes) {
  return db.lists.update(id, { ...changes, updatedAt: Date.now() });
}

export async function renameList(list, name) {
  const clean = name.trim();
  if (!clean || clean === list.name) return;
  const before = list.name;
  await updateList(list.id, { name: clean });
  pushUndo('Renamed list', () => updateList(list.id, { name: before }), { silent: true });
}

/** Delete a list with everything in it. It can be undone from the message that appears. */
export async function deleteList(list) {
  const entries = await db.entries.where('where').equals(listWhere(list.id)).toArray();
  const marks = await db.marks.where('listId').equals(list.id).toArray();
  const saved = await db.lists.get(list.id);
  await db.transaction('rw', db.lists, db.entries, db.marks, async () => {
    await db.entries.bulkDelete(entries.map((e) => e.id));
    await db.marks.bulkDelete(marks.map((m) => m.id));
    await db.lists.delete(list.id);
  });
  pushUndo(`Deleted the list “${list.name}”`, () =>
    db.transaction('rw', db.lists, db.entries, db.marks, async () => {
      await db.lists.put(saved);
      await db.entries.bulkPut(entries);
      await db.marks.bulkPut(marks);
    }));
}

/** Move a list to just before another one in the sidebar (or to the end). */
export async function moveList(listId, beforeId, lists) {
  const others = lists.filter((l) => l.id !== listId);
  const i = beforeId ? others.findIndex((l) => l.id === beforeId) : -1;
  let order;
  if (i === -1) order = (others.at(-1)?.order ?? 0) + 1000;
  else order = i === 0 ? others[0].order - 1000 : (others[i - 1].order + others[i].order) / 2;
  await updateList(listId, { order });
}

// ─── Trackers ────────────────────────────────────────────────────────────
// Each change reads the list fresh from the database first, so quick
// changes one after another (or from another tab) don't overwrite each other.

/** Change a tracker's rows: `change` gets the current rows and returns the new ones. */
function changeRows(listId, change) {
  return db.transaction('rw', db.lists, async () => {
    const current = await db.lists.get(listId);
    if (!current) return;
    await db.lists.update(listId, { rows: change(current.rows || []), updatedAt: Date.now() });
  });
}

export async function addRow(list, name) {
  const clean = name.trim();
  if (!clean) return;
  await changeRows(list.id, (rows) => [...rows, { id: newRowId(), name: clean }]);
}

export async function renameRow(list, rowId, name) {
  const clean = name.trim();
  if (!clean) return;
  await changeRows(list.id, (rows) => rows.map((r) => (r.id === rowId ? { ...r, name: clean } : r)));
}

/** Remove a tracker row and its squares (can be undone). */
export async function deleteRow(list, rowId) {
  const row = list.rows.find((r) => r.id === rowId);
  const index = list.rows.indexOf(row);
  const marks = await db.marks.where('listId').equals(list.id).filter((m) => m.rowId === rowId).toArray();
  await db.marks.bulkDelete(marks.map((m) => m.id));
  await changeRows(list.id, (rows) => rows.filter((r) => r.id !== rowId));
  pushUndo(`Removed “${row.name}”`, async () => {
    await changeRows(list.id, (rows) => {
      const copy = [...rows];
      copy.splice(index, 0, row);
      return copy;
    });
    await db.marks.bulkPut(marks);
  });
}

export async function moveRow(list, rowId, step) {
  await changeRows(list.id, (current) => {
    const rows = [...current];
    const i = rows.findIndex((r) => r.id === rowId);
    const j = i + step;
    if (i === -1 || j < 0 || j >= rows.length) return rows;
    [rows[i], rows[j]] = [rows[j], rows[i]];
    return rows;
  });
}

/** Fill or clear one square. */
export async function toggleMark(listId, rowId, date) {
  const id = `${listId}|${rowId}|${date}`;
  if (await db.marks.get(id)) await db.marks.delete(id);
  else await db.marks.put({ id, listId, rowId, date, month: date.slice(0, 7) });
}

/** Find the list an "@name" in quick-add means: an exact name first, then the start of a name, then anywhere. */
export function matchList(lists, word) {
  const w = word.toLowerCase().replace(/[\s_-]+/g, '');
  const squash = (s) => s.toLowerCase().replace(/[\s_-]+/g, '');
  const usable = lists.filter((l) => l.template !== 'tracker');
  return usable.find((l) => squash(l.name) === w)
    ?? usable.find((l) => squash(l.name).startsWith(w))
    ?? usable.find((l) => squash(l.name).includes(w))
    ?? null;
}
