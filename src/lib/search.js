// Search across every entry.
//
// - Case and accents don't matter ("cafe" finds "Café").
// - Several words must all appear, in any order ("dentist tue").
// - When a task was migrated, only its latest copy is shown, with a note
//   of where it came from, so one task doesn't fill the results.

import { glyphFor } from './parse.js';
import { isDayWhere, dateOfWhere } from './db.js';
import { shortLabel } from './dates.js';

/** Lowercase and strip accents, so "Café" and "cafe" match. */
export const normalize = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const FILTERS = {
  all: { label: 'everything', test: () => true },
  open: { label: 'open tasks', test: (e) => e.type === 'task' && e.state === 'open' },
  event: { label: 'events', test: (e) => e.type === 'event' },
  note: { label: 'notes', test: (e) => e.type === 'note' },
  priority: { label: '* priority', test: (e) => e.priority },
  idea: { label: '! ideas', test: (e) => e.idea },
};

/** Where an entry lives, in words: "Fri 20 Nov", "calendar · 5 Dec"… */
export function placeLabel(where, today) {
  if (isDayWhere(where)) {
    const d = dateOfWhere(where);
    return d === today ? 'today' : shortLabel(d);
  }
  if (where.startsWith('cal:')) return `calendar · ${shortLabel(dateOfWhere(where))}`;
  if (where.startsWith('month:')) return `month · ${dateOfWhere(where)}`;
  if (where.startsWith('list:')) return 'list';
  return where;
}

/** The date-ish part of a `where`, for sorting newest first. Lists and backlog sort last. */
const sortKey = (where) => (where.includes(':') && /\d/.test(where) ? dateOfWhere(where) : '');

/**
 * Find entries matching `query` and `filter`. Returns at most `limit`
 * results, newest first, each with its text split into highlighted parts.
 */
export function search(all, query, filter = 'all', limit = 100) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const test = FILTERS[filter]?.test ?? FILTERS.all.test;
  if (!words.length && filter === 'all') return [];

  const ids = new Set(all.map((e) => e.id));
  const results = all.filter((e) => {
    // Hide a migrated original when its copy still exists: the copy stands for both.
    if (e.movedTo && ids.has(e.movedTo.id)) return false;
    if (!test(e)) return false;
    const text = normalize(e.text);
    return words.every((w) => text.includes(w));
  });

  results.sort((a, b) => sortKey(b.where).localeCompare(sortKey(a.where)) || b.order - a.order);
  return results.slice(0, limit).map((e) => ({ entry: e, glyph: glyphFor(e), parts: highlight(e.text, words) }));
}

/**
 * Split text into [{ text, match }] pieces so matching words can be marked.
 * (Normalizing keeps the same length for ordinary text, so positions line up.)
 */
function highlight(text, words) {
  const norm = normalize(text);
  if (!words.length || norm.length !== text.length) return [{ text, match: false }];
  const marks = new Array(text.length).fill(false);
  for (const w of words) {
    let i = norm.indexOf(w);
    while (i !== -1) {
      for (let j = i; j < i + w.length; j++) marks[j] = true;
      i = norm.indexOf(w, i + w.length);
    }
  }
  const parts = [];
  for (let i = 0; i < text.length; i++) {
    const last = parts.at(-1);
    if (last && last.match === marks[i]) last.text += text[i];
    else parts.push({ text: text[i], match: marks[i] });
  }
  return parts;
}
