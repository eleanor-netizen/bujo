// Database questions asked by more than one screen.

import { db, dayWhere } from './db.js';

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
 * and are still running. Sorted by start date.
 */
export async function calendarBetween(from, to) {
  const starting = await db.entries.where('where').between(`cal:${from}`, `cal:${to}`, true, true).toArray();
  const running = await db.entries.where('endDate').aboveOrEqual(from).toArray();
  const ids = new Set(starting.map((e) => e.id));
  const earlier = running.filter((e) => !ids.has(e.id) && e.where.startsWith('cal:') && e.where < `cal:${from}`);
  return [...earlier, ...starting].sort((a, b) => a.where.localeCompare(b.where) || a.order - b.order);
}

/** All entries whose page is between two `where` strings (both included), in page order. */
export async function entriesBetween(fromWhere, toWhere) {
  const rows = await db.entries.where('where').between(fromWhere, toWhere, true, true).toArray();
  return rows.sort((a, b) => a.where.localeCompare(b.where) || a.order - b.order);
}
