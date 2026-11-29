// Calendar entries that cover more than one date: multi-day ones
// ("Lisbon trip, 3–7 Dec") and repeating ones ("Mum's birthday, every year").
//
// A calendar entry is saved once, on its first date (the date in its
// `where`, e.g. "cal:2026-12-03"). Two optional fields stretch it:
//
//   endDate      "2026-12-07": each occurrence runs from its start day up to
//                this many days later (so it's 3–7 Dec, 3–7 Dec next year…)
//   repeat       "weekly" | "monthly" | "yearly": it happens again every
//                week / month / year from the first date
//   repeatUntil  "2027-05-31": the last date a repeat may start (set when you
//                choose "stop repeating from here")
//   skipDates    ["2027-12-12"]: single occurrences you deleted ("just this one"),
//                listed by the date they would have started
//
// Nothing is copied: the views ask these helpers "does this entry show on
// that date?", so editing the entry once changes every occurrence.

import { dateOfWhere } from './db.js';
import { addDays, daysBetween, rangeLabel } from './dates.js';

export const REPEATS = ['weekly', 'monthly', 'yearly'];
export const REPEAT_LABELS = { weekly: 'every week', monthly: 'every month', yearly: 'every year' };

export const startOf = (entry) => dateOfWhere(entry.where);
const onCalendar = (entry) => entry.where.startsWith('cal:');
export const isMultiDay = (entry) => !!entry.endDate && onCalendar(entry) && entry.endDate > startOf(entry);
export const repeats = (entry) => REPEATS.includes(entry.repeat) && onCalendar(entry);

/** How many extra days each occurrence lasts (0 for a single day). */
const extraDays = (entry) => (isMultiDay(entry) ? daysBetween(startOf(entry), entry.endDate) : 0);

const daysInMonth = (y, m) => new Date(y, m, 0).getDate(); // m is 1–12

/** Does an occurrence of this entry START on this date? */
export function startsOn(entry, dateKey) {
  const first = startOf(entry);
  if (dateKey < first) return false;
  if (!repeats(entry)) return dateKey === first;
  if (entry.repeatUntil && dateKey > entry.repeatUntil) return false;
  if (entry.skipDates?.includes(dateKey)) return false;

  const [, fm, fd] = first.split('-').map(Number);
  const [y, m, d] = dateKey.split('-').map(Number);
  // On the 31st (or 29 Feb), shorter months use their last day instead.
  const sameDayOfMonth = d === Math.min(fd, daysInMonth(y, m));
  switch (entry.repeat) {
    case 'weekly': return daysBetween(first, dateKey) % 7 === 0;
    case 'monthly': return sameDayOfMonth;
    case 'yearly': return m === fm && sameDayOfMonth;
  }
  return false;
}

/** The start date of the occurrence that covers this date, or null if none does. */
export function occurrenceStart(entry, dateKey) {
  for (let k = 0; k <= extraDays(entry); k++) {
    const s = addDays(dateKey, -k);
    if (startsOn(entry, s)) return s;
  }
  return null;
}

/** Does this calendar entry show on this date? */
export const covers = (entry, dateKey) => occurrenceStart(entry, dateKey) !== null;

/** "3–7 Dec" for the occurrence covering `dateKey` (or the first one), or null if it's a single day. */
export function spanLabel(entry, dateKey = null) {
  if (!isMultiDay(entry)) return null;
  const s = (dateKey && occurrenceStart(entry, dateKey)) || startOf(entry);
  return rangeLabel(s, addDays(s, extraDays(entry)));
}

/** "day 2 of 5" for a multi-day entry on a given date, or null. */
export function dayOfSpan(entry, dateKey) {
  if (!isMultiDay(entry)) return null;
  const s = occurrenceStart(entry, dateKey);
  if (!s) return null;
  return `day ${daysBetween(s, dateKey) + 1} of ${extraDays(entry) + 1}`;
}

/** Birthdays, anniversaries, holidays: anything that comes round every year (shown in blue). */
export const isYearly = (entry) => repeats(entry) && entry.repeat === 'yearly';

/**
 * Shown in blue: anything that repeats every year, plus anything you've
 * marked as a special day (for holidays whose date moves, like Easter).
 */
export const isSpecial = (entry) => !!entry.special || isYearly(entry);

/** "↻ every year", or null. */
export const repeatLabel = (entry) => (repeats(entry) ? `↻ ${REPEAT_LABELS[entry.repeat]}` : null);

/**
 * The small grey note for a calendar entry shown on `dateKey`, e.g.
 * "3–7 Dec · day 2 of 5 · ↻ every year". `short` gives "2/5 ↻" for the Week view.
 */
export function calendarNote(entry, dateKey, { short = false } = {}) {
  if (short) {
    const day = dayOfSpan(entry, dateKey);
    const parts = [day && day.replace('day ', '').replace(' of ', '/'), repeats(entry) && '↻'].filter(Boolean);
    return parts.length ? parts.join(' ') : null;
  }
  const parts = [spanLabel(entry, dateKey), dayOfSpan(entry, dateKey), repeatLabel(entry)].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

/**
 * For the year-at-a-glance pages (year grid, future log): yearly repeats show
 * every year, but weekly and monthly ones only in the month they begin, so
 * the rent or a weekly class doesn't crowd out the key dates.
 */
export const showsInOverview = (entry, ym) =>
  !repeats(entry) || entry.repeat === 'yearly' || startOf(entry).slice(0, 7) === ym;

/** The first date in `dates` (in order) on which the entry shows, or null. */
export const firstCovered = (entry, dates) => dates.find((d) => covers(entry, d)) ?? null;

/**
 * Pull a repeat word off the end of a calendar line:
 * "Mum's birthday yearly" → { text: "Mum's birthday", repeat: "yearly" }.
 */
export function extractRepeat(text) {
  const m = text.match(/\s+(?:\(\s*)?(every\s+year|yearly|annually|every\s+month|monthly|every\s+week|weekly)(?:\s*\))?\s*$/i);
  if (!m) return { text, repeat: null };
  const word = m[1].toLowerCase();
  const repeat = /year|annual/.test(word) ? 'yearly' : /month/.test(word) ? 'monthly' : 'weekly';
  return { text: text.slice(0, m.index).trim(), repeat };
}
