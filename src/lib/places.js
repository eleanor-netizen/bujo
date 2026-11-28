// Describing where an entry lives, in words, for labels like
// "→ Sun 29 Nov", "from today" or "calendar · Thu 3 Dec".

import { isDayWhere, dateOfWhere } from './db.js';
import { shortLabel, monthLabel } from './dates.js';

export function placeLabel(where, today) {
  if (isDayWhere(where)) {
    const d = dateOfWhere(where);
    return d === today ? 'today' : shortLabel(d);
  }
  if (where.startsWith('cal:')) return `calendar · ${shortLabel(dateOfWhere(where))}`;
  if (where.startsWith('month:')) return monthLabel(dateOfWhere(where));
  if (where.startsWith('list:')) return 'a list';
  if (where === 'backlog') return 'the backlog';
  return where;
}
