// The journal's storage.
//
// Everything is saved in your browser's IndexedDB (a built-in database
// every modern browser has), through a small library called Dexie.
// Nothing is ever sent to a server.
//
// WHY ONE RECORD PER ENTRY: each bullet is saved as its own row, and every
// change only touches the fields that changed. If you have the journal open
// in two tabs, a change in one tab can't wipe out a change made in the
// other, and Dexie tells every open tab about changes straight away so they
// all stay in sync.
//
// ─── The shape of an entry ────────────────────────────────────────────────
//
// {
//   id:        "e_…"              unique id
//   type:      "task" | "event" | "note" | "heading" (a subhead, in lists only)
//   text:      "Call the dentist"
//   state:     "open" | "done" | "migrated" | "scheduled" | "cancelled"
//              (tasks only; events and notes have state = null)
//   priority:  true/false          the * signifier
//   idea:      true/false          the ! signifier
//   where:     which page it lives on, as one string:
//                "day:2026-11-28"   a daily log
//                "cal:2026-12-05"   a line on a monthly calendar page   (phase 3)
//                "month:2026-12"    a monthly task list / future log    (phase 3)
//                "list:<listId>"    a collection                        (phase 5)
//                "backlog"          not scheduled anywhere yet          (phase 5)
//                "meal:2026-12-01:dinner"  a line in the Meals grid
//                                   (breakfast | lunch | dinner | snacks)
//   order:     number used to sort entries on a page (lower = higher up)
//   movedFrom: { id, where } if this is the copy made by a migration
//   movedTo:   { id, where } if this one was migrated/scheduled onward
//   endDate:   "2026-12-07" for a multi-day calendar entry (it runs from the
//              date in `where` up to and including this day), otherwise null
//   repeat:    "weekly" | "monthly" | "yearly" for a repeating calendar entry
//   repeatUntil: the last date a repeat may start, or null (see spans.js)
//   skipDates: occurrences of a repeat you deleted one at a time (see spans.js)
//   special:   true to show it in blue, like a birthday (e.g. Easter)
//   inYear:    true to show this calendar line in the Year view's grid
//   history:   [{ at, action, from?, to? }]  a small log of what happened
//   createdAt, updatedAt: timestamps (milliseconds)
// }
//
// MIGRATION, like on paper: the original stays where it was and is marked
// ">" (migrated) or "<" (scheduled). A fresh copy is created on the new
// page, and the two point at each other through movedFrom / movedTo.

import Dexie from 'dexie';

export const db = new Dexie('bujo');

// The part in quotes lists the fields Dexie can look things up by quickly.
// "[state+where]" lets us ask "all open tasks on day pages", which powers
// the "Still open from earlier" section.
db.version(1).stores({
  entries: 'id, where, [state+where], updatedAt',
  lists: 'id',
  settings: 'key',
});

// Version 2 adds a quick lookup by end date, so a multi-day event that
// started last month still shows up this month. (Existing journals are
// upgraded automatically the next time the app opens; nothing is lost.)
db.version(2).stores({
  entries: 'id, where, [state+where], updatedAt, endDate',
});

// Version 4 adds progress-tracker squares ("marks") and list ordering.
// A mark is one filled square: tracker list + row + date. Saving each square
// separately means two open tabs can't overwrite each other's ticks.
//   lists: { id, name, template: 'braindump' | 'tracker' | 'plain', order,
//            rows: [{ id, name }] (trackers), hideDone (plain lists), createdAt, updatedAt }
//   marks: { id: "<listId>|<rowId>|<date>", listId, rowId, date, month }

// Version 3 adds a lookup for repeating entries (birthdays and so on), which
// can start years before the month you're looking at.
db.version(3).stores({
  entries: 'id, where, [state+where], updatedAt, endDate, repeat',
});

db.version(4).stores({
  lists: 'id, order',
  marks: 'id, listId, [listId+month]',
});

// ─── Small helpers for the `where` strings ────────────────────────────────

export const dayWhere = (dateKey) => `day:${dateKey}`;
export const calWhere = (dateKey) => `cal:${dateKey}`;
export const monthWhere = (ym) => `month:${ym}`;
export const BACKLOG = 'backlog'; // tasks that don't belong to a particular day yet
export const listWhere = (listId) => `list:${listId}`;
export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snacks'];
export const mealWhere = (dateKey, slot) => `meal:${dateKey}:${slot}`;
/** "meal:2026-12-01:dinner" → { date: "2026-12-01", slot: "dinner" } */
export const parseMealWhere = (where) => ({ date: where.slice(5, 15), slot: where.slice(16) });
export const isDayWhere = (where) => where.startsWith('day:');
export const dateOfWhere = (where) => where.slice(where.indexOf(':') + 1);

export function newId() {
  return 'e_' + crypto.randomUUID();
}

// ─── Settings (simple key → value pairs) ─────────────────────────────────

export async function getSetting(key, fallback = null) {
  const row = await db.settings.get(key);
  return row ? row.value : fallback;
}

export function setSetting(key, value) {
  return db.settings.put({ key, value });
}

// ─── Creating and changing entries ────────────────────────────────────────

/** Build a new entry object (doesn't save it). */
export function makeEntry({ id = newId(), type = 'task', text, priority = false, idea = false, where, order, endDate = null, repeat = null }) {
  const now = Date.now();
  return {
    id,
    type,
    text: text.trim(),
    state: type === 'task' ? 'open' : null,
    priority,
    idea,
    where,
    order: order ?? now, // new entries go to the bottom of the page
    movedFrom: null,
    movedTo: null,
    endDate: where.startsWith('cal:') ? endDate : null,
    repeat: where.startsWith('cal:') && type !== 'task' ? repeat : null,
    repeatUntil: null,
    skipDates: [],
    special: false,
    inYear: false,
    history: [{ at: now, action: 'created', to: where }],
    createdAt: now,
    updatedAt: now,
  };
}

/** Save a new entry. Returns its id. */
export async function addEntry(fields) {
  const entry = makeEntry(fields);
  await db.entries.add(entry);
  return entry.id;
}

/**
 * Change some fields of an entry. Only the fields you pass are written,
 * so two tabs editing different things don't clash.
 * `action` (optional) adds a line to the entry's history: either a word
 * like "done", or an object like { action: 'moved', from, to }.
 */
export function updateEntry(id, changes, action = null) {
  return db.entries.where('id').equals(id).modify((e) => {
    Object.assign(e, changes);
    e.updatedAt = Date.now();
    if (action) {
      const item = typeof action === 'string' ? { action } : action;
      e.history = [...(e.history || []), { at: e.updatedAt, ...item }];
    }
  });
}

/** Move an entry to another page (or another spot on the same page) without leaving a trace behind. */
export function moveEntry(id, toWhere, order, fromWhere, extra = {}) {
  const action = toWhere === fromWhere ? null : { action: 'moved', from: fromWhere, to: toWhere };
  return updateEntry(id, { where: toWhere, order, ...extra }, action);
}

/** Set a task's state: open, done or cancelled. */
export function setState(id, state) {
  return updateEntry(id, { state }, state);
}

/** Switch between task, event and note. */
export function setType(id, type) {
  return updateEntry(id, { type, state: type === 'task' ? 'open' : null }, `type:${type}`);
}

export function deleteEntry(id) {
  return db.entries.delete(id);
}

/**
 * Migrate (">") or schedule ("<") a task to another page.
 * The original is marked and stays put; a linked copy is created at `toWhere`.
 * `newCopyId` can be passed in so the undo system knows the id in advance.
 */
export async function moveForward(id, toWhere, kind /* 'migrated' | 'scheduled' */, newCopyId = newId(), order = undefined) {
  await db.transaction('rw', db.entries, async () => {
    const original = await db.entries.get(id);
    if (!original) return;
    const now = Date.now();

    const copy = makeEntry({
      id: newCopyId,
      type: original.type,
      text: original.text,
      priority: original.priority,
      idea: original.idea,
      where: toWhere,
      order,
    });
    copy.movedFrom = { id: original.id, where: original.where };
    copy.history = [...(original.history || []), { at: now, action: kind, from: original.where, to: toWhere }];
    await db.entries.add(copy);

    await db.entries.update(id, {
      state: kind,
      movedTo: { id: copy.id, where: toWhere },
      updatedAt: now,
      history: [...(original.history || []), { at: now, action: kind, from: original.where, to: toWhere }],
    });
  });
  return newCopyId;
}

// ─── Asking the browser to keep our data ─────────────────────────────────

/**
 * Browsers may clear website data when the disk is nearly full, unless the
 * site asks for "persistent" storage. We ask once at startup. Most browsers
 * grant this quietly for sites you use often.
 */
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // Not supported: nothing to do.
  }
}
