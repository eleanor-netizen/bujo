// Describing where an entry lives, in words, for labels like
// "→ Sun 29 Nov", "from today" or "calendar · Thu 3 Dec".

import { isDayWhere, dateOfWhere } from './db.js';
import { shortLabel, monthLabel, rangeLabel } from './dates.js';

/** `endDate` (optional) is a multi-day entry's last day. */
export function placeLabel(where, today, endDate = null) {
  if (isDayWhere(where)) {
    const d = dateOfWhere(where);
    return d === today ? 'today' : shortLabel(d);
  }
  if (where.startsWith('cal:')) {
    const start = dateOfWhere(where);
    return `calendar · ${endDate && endDate > start ? rangeLabel(start, endDate) : shortLabel(start)}`;
  }
  if (where.startsWith('month:')) return monthLabel(dateOfWhere(where));
  if (where.startsWith('list:')) return 'a list';
  if (where === 'backlog') return 'unscheduled';
  if (where.startsWith('meal:')) {
    const date = where.slice(5, 15);
    return `${where.slice(16)} · ${date === today ? 'today' : shortLabel(date)}`;
  }
  return where;
}
