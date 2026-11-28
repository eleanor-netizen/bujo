// Which entry is selected, being edited, or being scheduled, plus the
// keyboard shortcuts that act on it. Shared by the Day and Week views so
// the keys always do the same thing.

import { app } from './app.svelte.js';
import * as act from './actions.js';

export class EntrySelection {
  selectedId = $state(null);
  editingId = $state(null);
  schedulingId = $state(null);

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

  get selected() {
    return this.getRows().find((e) => e.id === this.selectedId) ?? null;
  }

  clear() {
    this.selectedId = this.editingId = this.schedulingId = null;
  }

  move(step) {
    const rows = this.getRows();
    if (!rows.length) return;
    const i = rows.findIndex((e) => e.id === this.selectedId);
    const next = i === -1 ? (step > 0 ? 0 : rows.length - 1) : Math.min(rows.length - 1, Math.max(0, i + step));
    this.selectedId = rows[next].id;
  }

  /** Before something disappears from the list, move the selection to its neighbour. */
  selectNeighbour() {
    const rows = this.getRows();
    const i = rows.findIndex((e) => e.id === this.selectedId);
    this.selectedId = (rows[i + 1] ?? rows[i - 1])?.id ?? null;
  }

  /** The props an EntryRow needs to show and change its selection state. */
  rowProps(entry) {
    return {
      entry,
      selected: entry.id === this.selectedId,
      editing: entry.id === this.editingId,
      scheduling: entry.id === this.schedulingId,
      onselect: () => (this.selectedId = entry.id),
      onedit: () => { this.selectedId = entry.id; this.editingId = entry.id; },
      onschedule: () => { this.selectedId = entry.id; this.schedulingId = entry.id; },
      onstopedit: () => (this.editingId = null),
      onstopschedule: () => (this.schedulingId = null),
    };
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
      case '<': if (entry.type === 'task' && entry.state === 'open') this.schedulingId = entry.id; break;
      case '*': act.togglePriority(entry); break;
      case '!': act.toggleIdea(entry); break;
      case '.': act.changeType(entry, 'task'); break;
      case 'o': act.changeType(entry, 'event'); break;
      case '-': act.changeType(entry, 'note'); break;
      case 'Enter': e.preventDefault(); this.editingId = entry.id; break;
      case 'Delete': case 'Backspace': e.preventDefault(); this.selectNeighbour(); act.remove(entry); break;
      default: return false;
    }
    return true;
  }
}
