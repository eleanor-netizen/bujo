// Database questions asked by more than one screen.

import { db, dayWhere } from './db.js';
import { REPEATS } from './spans.js';

/**
 * "Still open from earlier": every open task on a day page dated before
 * `today`, oldest first. ("day:" sorts before every "day:YYYY-MM-DD", and the
 * upper bound is left out, so today itself isn't included.)
 */
export async function openBefore(today) {
  const rows = await db.entries.where('[state+where]').between(['open', 'day:'], ['open', dayWhere(today)]).toArray();
  return rows.sort((a, b) => a.where.localeCompare(b.where) || a.order - b.order);
}

/**
 * Every calendar entry that touches the dates `from`..`to` (both included):
 * ones that start in that range, plus multi-day ones that started earlier
 * and are still running, plus repeating ones that began earlier. Sorted
 * by their order on the page (the views pick out which dates each covers).
 */
export async function calendarBetween(from, to) {
  const starting = await db.entries.where('where').between(`cal:${from}`, `cal:${to}`, true, true).toArray();
  const running = await db.entries.where('endDate').aboveOrEqual(from).toArray();
  // Repeating entries that began any time before the end of the range.
  // (The views then check which dates each one actually lands on.)
  const repeating = await db.entries.where('repeat').anyOf(REPEATS).toArray();
  const seen = new Set(starting.map((e) => e.id));
  const earlier = [...running, ...repeating].filter((e) => {
    if (seen.has(e.id) || !e.where.startsWith('cal:') || e.where >= `cal:${from}`) return false;
    seen.add(e.id);
    return true;
  });
  return [...earlier, ...starting].sort((a, b) => a.order - b.order);
}

/**
 * Everything a migration session walks through: every open task from
 *   - day pages before today (including earlier this month),
 *   - calendar lines before today, and
 *   - the task lists of months that have ended,
 * oldest first. This month's own task list isn't included: it's already here.
 */
export async function tasksToMigrate(today) {
  const thisMonth = today.slice(0, 7);
  const ranges = [
    ['day:', `day:${today}`],
    ['cal:', `cal:${today}`],
    ['month:', `month:${thisMonth}`],
  ];
  const found = [];
  for (const [lo, hi] of ranges) {
    found.push(...(await db.entries.where('[state+where]').between(['open', lo], ['open', hi]).toArray()));
  }
  const dateOf = (e) => e.where.slice(e.where.indexOf(':') + 1);
  return found
    .filter((e) => e.type === 'task')
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)) || a.order - b.order);
}

/** All entries whose page is between two `where` strings (both included), in page order. */
export async function entriesBetween(fromWhere, toWhere) {
  const rows = await db.entries.where('where').between(fromWhere, toWhere, true, true).toArray();
  return rows.sort((a, b) => a.where.localeCompare(b.where) || a.order - b.order);
}
