// Which entry is selected, being edited, or being scheduled, plus the
// keyboard shortcuts that act on it. Shared by the Day and Week views so
// the keys always do the same thing.

import { app } from './app.svelte.js';
import * as act from './actions.js';
import { repeats } from './spans.js';

export class EntrySelection {
  selectedId = $state(null);
  editingId = $state(null);
  editFocus = $state('text'); // 'text', or 'end' to start editing in the "until" date box
  schedulingId = $state(null);
  deletingId = $state(null); // a repeating entry asking "from here on, or every one?"

  /**
   * getRows: returns every visible entry in on-screen order.
   * leaves(entry): true if migrating this entry makes it disappear from
   * view (e.g. a task in "still open from earlier"), so we can move the
   * selection along first.
   */
  constructor(getRows, leaves = () => false) {
    this.getRows = getRows;
    this.leaves = leaves;
  }

  /** The rows, without repeats (a multi-day entry can appear on several days). */
  rows() {
    const seen = new Set();
    return this.getRows().filter((e) => !seen.has(e.id) && seen.add(e.id));
  }

  get selected() {
    return this.rows().find((e) => e.id === this.selectedId) ?? null;
  }

  clear() {
    this.selectedId = this.editingId = this.schedulingId = this.deletingId = null;
  }

  move(step) {
    const rows = this.rows();
    if (!rows.length) return;
    const i = rows.findIndex((e) => e.id === this.selectedId);
    const next = i === -1 ? (step > 0 ? 0 : rows.length - 1) : Math.min(rows.length - 1, Math.max(0, i + step));
    this.selectedId = rows[next].id;
  }

  /** Before something disappears from the list, move the selection to its neighbour. */
  selectNeighbour() {
    const rows = this.rows();
    const i = rows.findIndex((e) => e.id === this.selectedId);
    this.selectedId = (rows[i + 1] ?? rows[i - 1])?.id ?? null;
  }

  /** The props an EntryRow needs to show and change its selection state. */
  rowProps(entry) {
    return {
      entry,
      selected: entry.id === this.selectedId,
      editing: entry.id === this.editingId,
      editFocus: this.editFocus,
      scheduling: entry.id === this.schedulingId,
      deleting: entry.id === this.deletingId,
      onstopdelete: () => (this.deletingId = null),
      onselect: () => (this.selectedId = entry.id),
      onedit: () => { this.selectedId = entry.id; this.editFocus = 'text'; this.editingId = entry.id; },
      onschedule: () => { this.selectedId = entry.id; this.schedulingId = entry.id; },
      onrange: () => { this.selectedId = entry.id; this.editFocus = 'end'; this.editingId = entry.id; },
      onstopedit: () => (this.editingId = null),
      onstopschedule: () => (this.schedulingId = null),
    };
  }

  /**
   * Clicking empty space clears the selection. Clicks on an entry, a button,
   * a box you type in, or a pop-up don't count as "empty space".
   */
  clickAway(e) {
    if (!this.selectedId || this.editingId || this.schedulingId || this.deletingId) return;
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (t.closest('li.row, .running, button, input, select, textarea, label, a, [role="dialog"], .toast')) return;
    this.selectedId = null;
  }

  /** Handle j/k and the keys that act on the selected entry. Returns true if the key was used. */
  handleKey(e) {
    switch (e.key) {
      case 'j': case 'ArrowDown': e.preventDefault(); this.move(1); return true;
      case 'k': case 'ArrowUp': e.preventDefault(); this.move(-1); return true;
      case 'Escape': this.selectedId = null; return true;
    }
    const entry = this.selected;
    if (!entry) return false;
    switch (e.key) {
      case 'x': act.toggleDone(entry); break;
      case 'c': act.toggleCancel(entry); break;
      case '>': if (this.leaves(entry)) this.selectNeighbour(); act.migrate(entry, app.today); break;
      case '<': if (act.canSchedule(entry)) this.schedulingId = entry.id; break;
      case '*': act.togglePriority(entry); break;
      case '!': act.toggleIdea(entry); break;
      case 'h': act.toggleSpecial(entry); break; // h for holiday: show it in blue
      case 'y': if (!entry.where.startsWith('cal:')) return false; act.toggleInYear(entry); break; // y for year grid
      case '.': act.changeType(entry, 'task'); break;
      case 'o': act.changeType(entry, 'event'); break;
      case '-': act.changeType(entry, 'note'); break;
      case '#': if (!entry.where.startsWith('list:')) return false; act.changeType(entry, 'heading'); break; // subhead (lists only)
      case 'Enter': e.preventDefault(); this.editFocus = 'text'; this.editingId = entry.id; break;
      case 'r': // set how long a calendar entry runs
        if (!entry.where.startsWith('cal:')) return false;
        e.preventDefault(); this.editFocus = 'end'; this.editingId = entry.id; break;
      case 'Delete': case 'Backspace':
        e.preventDefault();
        if (repeats(entry)) { this.deletingId = entry.id; break; } // ask first: see EntryRow
        this.selectNeighbour(); act.remove(entry); break;
      default: return false;
    }
    return true;
  }
}
