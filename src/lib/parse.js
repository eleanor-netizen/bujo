// Rapid-logging prefixes.
//
// You can start a line with any of these, followed by a space:
//   -  note        o  event        .  task (also the default, with nothing)
//   *  priority    !  idea / inspiration
// They can be combined, e.g. "* o Dinner with Sam" is a priority event.
// The prefixes are removed from the saved text.

/**
 * Pull prefixes off the front of a line.
 * Returns { type, priority, idea, text, consumed } where `consumed` is true
 * if at least one prefix was found. `type` is null if no type prefix was given.
 */
export function parsePrefixes(line) {
  let rest = line;
  let type = null;
  let priority = false;
  let idea = false;
  let consumed = false;

  // Keep peeling off "X " tokens until the start of the line isn't one.
  for (;;) {
    const m = rest.match(/^([-o*!•.])\s+/);
    if (!m) break;
    const token = m[1];
    if (token === '*') priority = true;
    else if (token === '!') idea = true;
    else if (type) break; // a second type marker is just text
    else type = token === '-' ? 'note' : token === 'o' ? 'event' : 'task';
    rest = rest.slice(m[0].length);
    consumed = true;
  }
  return { type, priority, idea, text: rest, consumed };
}

/** The bullet glyph for an entry, following the Ryder Carroll method. */
export function glyphFor(entry) {
  if (entry.type === 'heading') return '#'; // a subhead in a list
  if (entry.type === 'event') return '○';
  if (entry.type === 'note') return '–';
  switch (entry.state) {
    case 'done': return '×';
    case 'migrated': return '>';
    case 'scheduled': return '<';
    default: return '•'; // open and cancelled (cancelled is shown struck through)
  }
}

export const TYPE_ORDER = ['task', 'event', 'note'];
export const nextType = (t) => TYPE_ORDER[(TYPE_ORDER.indexOf(t) + 1) % TYPE_ORDER.length];

/**
 * Used while you type in an entry box: if the line now starts with a
 * prefix, take it off and turn it into the bullet type / signifier instead.
 * `pending` is { type, priority, idea } and is updated in place.
 * Returns the text that should stay in the box.
 */
export function absorbPrefixes(value, pending, { headings = false } = {}) {
  // In lists, "# " at the very start makes the line a subhead.
  if (headings && /^#\s/.test(value)) {
    pending.type = 'heading';
    pending.priority = pending.idea = false;
    return value.replace(/^#\s+/, '');
  }
  const p = parsePrefixes(value);
  if (!p.consumed) return value;
  if (p.type) pending.type = p.type;
  if (p.priority) pending.priority = !pending.priority;
  if (p.idea) pending.idea = !pending.idea;
  return p.text;
}
