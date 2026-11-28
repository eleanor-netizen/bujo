// Date helpers.
//
// Every day in the journal is identified by a "date key": a plain string
// like "2026-11-28", always in YOUR local time zone (not UTC), so that
// "today" flips over at your midnight. Strings like this also sort
// correctly, which makes "everything before today" a simple comparison.

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

const pad = (n) => String(n).padStart(2, '0');

/** Date object → "YYYY-MM-DD" in local time. */
export function toKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD" → Date object at local midnight. */
export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey() {
  return toKey(new Date());
}

/** Shift a date key by n days (n can be negative). */
export function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

/** Pieces for the big page heading: { day: 28, weekday: 'Saturday', month: 'November', year: 2026 } */
export function longParts(key) {
  const d = fromKey(key);
  return { day: d.getDate(), weekday: WEEKDAYS[d.getDay()], month: MONTHS[d.getMonth()], year: d.getFullYear() };
}

/** Short label like "Thu 26 Nov", adding the year only if it isn't this year. */
export function shortLabel(key) {
  const d = fromKey(key);
  const base = `${WEEKDAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
  return d.getFullYear() === new Date().getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** Whole days from date key a to date key b (b later → positive). */
export function daysBetween(a, b) {
  return Math.round((fromKey(b) - fromKey(a)) / 86400000);
}

/**
 * A short label for a date range: "3–7 Dec", "28 Feb – 2 Mar",
 * adding the year if it isn't this year.
 */
export function rangeLabel(start, end) {
  const a = fromKey(start);
  const b = fromKey(end);
  const mon = (d) => MONTHS[d.getMonth()].slice(0, 3);
  const yr = b.getFullYear() === new Date().getFullYear() ? '' : ` ${b.getFullYear()}`;
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${a.getDate()}–${b.getDate()} ${mon(b)}${yr}`;
  return `${a.getDate()} ${mon(a)} – ${b.getDate()} ${mon(b)}${yr}`;
}

/** Milliseconds from now until the next local midnight. */
export function msUntilMidnight() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next - now;
}

/** The Monday of the week containing this date (weeks start on Monday). */
export function mondayOf(key) {
  const d = fromKey(key);
  const daysSinceMonday = (d.getDay() + 6) % 7; // Sunday → 6, Monday → 0
  return addDays(key, -daysSinceMonday);
}

/** The 7 date keys of the week containing this date, Monday first. */
export function weekDays(key) {
  const monday = mondayOf(key);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** ISO week number (the "week 48" kind, where weeks start on Monday). */
export function weekNumber(key) {
  const d = fromKey(key);
  const thursday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const firstThursday = new Date(thursday.getFullYear(), 0, 4);
  return 1 + Math.round(((thursday - firstThursday) / 86400000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
}

/** "23–29 November" or "30 November – 6 December" for a week. */
export function weekRangeLabel(key) {
  const days = weekDays(key);
  const a = longParts(days[0]);
  const b = longParts(days[6]);
  if (a.month === b.month) return `${a.day}–${b.day} ${a.month}`;
  return `${a.day} ${a.month} – ${b.day} ${b.month}`;
}

/** "2026-11" → "November 2026" */
export function monthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** Shift a "YYYY-MM" month key by n months. */
export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/**
 * The weeks to draw for a month calendar: an array of weeks, each an array
 * of 7 date keys (Monday first), covering the whole month.
 */
export function monthGrid(ym) {
  const first = `${ym}-01`;
  const weeks = [];
  let monday = mondayOf(first);
  do {
    weeks.push(weekDays(monday));
    monday = addDays(monday, 7);
  } while (monday.slice(0, 7) === ym);
  return weeks;
}
