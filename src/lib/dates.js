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

/** Milliseconds from now until the next local midnight. */
export function msUntilMidnight() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next - now;
}
