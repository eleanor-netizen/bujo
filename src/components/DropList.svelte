<!--
  A list of entries that you can drag entries into.
  It shows a thin blue line where the entry will land, and on drop asks
  actions.drop() to do the right thing (reorder, move, or migrate).
  Pass `where` = null for a list you can drag FROM but not onto.
  Pass `onreorder(id, beforeId)` for a list that can only be rearranged
  (its own entries dragged up and down), e.g. the Day view's events.
  Priority (*) entries get a pale yellow highlighter stroke in every list.
-->
<script>
  import { db } from '../lib/db.js';
  import { app } from '../lib/app.svelte.js';
  import * as act from '../lib/actions.js';
  import EntryRow from './EntryRow.svelte';

  let { entries, where = null, selection, compact = false, showOrigin = false, emptyHint = '', noteFor = null, onDate = null, onDateFor = null, highlightPriority = true, yearToggle = false, checkbox = false, onnoteclick = null, onreorder = null } = $props();

  // Where the dragged entry would land: before this entry id, or 'end'.
  let dropAt = $state(null);

  const DRAG_TYPE = 'application/x-bujo-entry';
  const isEntryDrag = (e) => e.dataTransfer?.types.includes(DRAG_TYPE);

  function ondragover(e) {
    if ((!where && !onreorder) || !isEntryDrag(e)) return;
    e.preventDefault(); // allows dropping here
    e.stopPropagation(); // this list handles it, not whatever it sits inside
    e.dataTransfer.dropEffect = 'move';
    const li = e.target.closest?.('li[data-id]');
    if (!li) {
      dropAt = 'end';
      return;
    }
    // Upper half of a row → land before it; lower half → before the next one.
    const box = li.getBoundingClientRect();
    if (e.clientY < box.top + box.height / 2) {
      dropAt = li.dataset.id;
    } else {
      const i = entries.findIndex((x) => x.id === li.dataset.id);
      dropAt = entries[i + 1]?.id ?? 'end';
    }
  }

  function ondragleave(e) {
    // Only clear when the pointer actually leaves the list (not when it moves between rows).
    if (!e.currentTarget.contains(e.relatedTarget)) dropAt = null;
  }

  async function ondrop(e) {
    if ((!where && !onreorder) || !isEntryDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const id = e.dataTransfer.getData(DRAG_TYPE);
    const beforeId = dropAt === 'end' ? null : dropAt;
    dropAt = null;
    if (onreorder) {
      // Rearrange-only list: ignore anything dragged in from elsewhere.
      if (entries.some((x) => x.id === id) && id !== beforeId) await onreorder(id, beforeId);
      return;
    }
    const entry = await db.entries.get(id);
    if (entry) await act.drop(entry, where, beforeId, entries, app.today);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<ul class="list" class:compact class:open-empty={where && !entries.length} class:target={dropAt !== null} class:drop-end={dropAt === 'end'} {ondragover} {ondragleave} {ondrop}>
  {#each entries as entry (entry.id)}
    <EntryRow {...selection.rowProps(entry)} canReorder={!!onreorder} {compact} {showOrigin} note={noteFor ? noteFor(entry) : null} onDate={onDateFor ? onDateFor(entry) : onDate} {highlightPriority} {yearToggle} {checkbox} onnoteclick={onnoteclick ? () => onnoteclick(entry) : null} dropBefore={dropAt === entry.id} />
  {/each}
  {#if !entries.length && emptyHint}
    <li class="hint">{emptyHint}</li>
  {/if}
</ul>

<style>
  .list {
    margin: 0;
    padding: 0;
    display: grid;
    align-content: start;
    border-radius: 6px;
    position: relative;
  }
  .list.compact { min-height: var(--line); }
  .list.open-empty { min-height: var(--line); } /* an empty page still has room to drop onto */
  .list.drop-end { box-shadow: inset 0 -2px 0 var(--accent); }
  .hint { list-style: none; color: var(--ink-muted); font-size: 0.85rem; }
</style>
