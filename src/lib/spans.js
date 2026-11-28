// Multi-day calendar entries ("Lisbon trip, 3–7 Dec").
//
// A calendar entry normally belongs to one date: the one in its `where`
// ("cal:2026-12-03"). If it also has an `endDate`, it covers every day from
// the start up to and including the end date. These helpers answer
// "does this entry cover that day?" and "which day of the trip is it?".

import { dateOfWhere } from './db.js';
import { daysBetween, rangeLabel } from './dates.js';

export const startOf = (entry) => dateOfWhere(entry.where);
export const isMultiDay = (entry) => !!entry.endDate && entry.where.startsWith('cal:') && entry.endDate > startOf(entry);

/** Does this calendar entry cover this date? */
export function covers(entry, dateKey) {
  const start = startOf(entry);
  if (!isMultiDay(entry)) return start === dateKey;
  return start <= dateKey && dateKey <= entry.endDate;
}

/** "3–7 Dec" for a multi-day entry, or null. */
export function spanLabel(entry) {
  return isMultiDay(entry) ? rangeLabel(startOf(entry), entry.endDate) : null;
}

/** "day 2 of 5" for a multi-day entry on a given date, or null. */
export function dayOfSpan(entry, dateKey) {
  if (!isMultiDay(entry)) return null;
  const total = daysBetween(startOf(entry), entry.endDate) + 1;
  const n = daysBetween(startOf(entry), dateKey) + 1;
  return `day ${n} of ${total}`;
}
