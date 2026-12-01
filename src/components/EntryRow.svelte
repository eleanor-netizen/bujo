<!--
  One line in a log: signifier · bullet · text · a small note on the right.
  Click the bullet to tick a task done. Double-click the text to edit it.
  Calendar entries also get "until" (run over several days) and "repeats"
  (every week / month / year) while editing; press r to jump straight there.
  Deleting a repeating entry asks whether to stop from this date or delete
  every occurrence.
  Hovering (or selecting with the keyboard) shows small action buttons.
  Drag a row by grabbing it anywhere to move it (see DropList.svelte).
  `compact` is the smaller version used in the Week view.
-->
<script>
  import { untrack } from 'svelte';
  import { glyphFor } from '../lib/parse.js';
  import { addDays, addMonths, shortLabel, monthLabel } from '../lib/dates.js';
  import { repeats, isSpecial, occurrenceStart } from '../lib/spans.js';
  import { placeLabel } from '../lib/places.js';
  import { app } from '../lib/app.svelte.js';
  import * as act from '../lib/actions.js';

  let {
    entry,
    selected = false,
    editing = false,
    editFocus = 'text', // 'end' starts editing in the "until" box
    deleting = false, // showing the "delete which?" choice for a repeating entry
    onDate = null, // the date this row is being shown on (for repeating entries)
    onstopdelete,
    scheduling = false,
    showOrigin = false, // for "still open from earlier": show which day it came from
    compact = false, // smaller rows for the Week view: no action buttons or side notes
    dropBefore = false, // show the "it'll land here" line above this row
    note = null, // replaces the small grey note on the right, if given
    highlightPriority = false, // Month/Year pages: put a highlighter stroke behind * priority entries
    yearToggle = false, // Month page: show the "year" tick that puts this line in the Year grid
    checkbox = false, // checklists: show tasks as ☐ / ☑ instead of • / ×
    onnoteclick = null, // makes the grey note on the right a link (the Ideas page: "go to where it was written")
    canReorder = false, // in a rearrange-only list, any row can be dragged (even repeating ones)
    onselect,
    onedit,
    onschedule,
    onrange,
    onstopedit,
    onstopschedule,
  } = $props();

  let draft = $state('');
  let draftEnd = $state('');
  let draftRepeat = $state('');
  let draftSpecial = $state(false);
  let draftInYear = $state(false);
  let endBox = $state();
  const isCal = $derived(entry.where.startsWith('cal:'));
  const start = $derived(entry.where.slice(entry.where.indexOf(':') + 1));
  let scheduleDate = $state('');
  let scheduleMonth = $state('');
  const laterMonths = $derived(Array.from({ length: 12 }, (_, i) => addMonths(app.today.slice(0, 7), i + 1)));
  let editBox = $state();
  let dateBox = $state();
  let rowEl = $state();

  // When editing starts, copy the text into the edit box and focus it.
  // (untrack: if another tab changes this entry meanwhile, don't wipe what you're typing.)
  $effect(() => {
    if (editing) {
      draft = untrack(() => entry.text);
      draftEnd = untrack(() => entry.endDate ?? '');
      draftRepeat = untrack(() => entry.repeat ?? '');
      draftSpecial = untrack(() => !!entry.special);
      draftInYear = untrack(() => !!entry.inYear);
      const target = untrack(() => editFocus) === 'end' ? 'end' : 'text';
      queueMicrotask(() => (target === 'end' ? endBox : editBox)?.focus());
    }
  });

  $effect(() => {
    if (scheduling) {
      scheduleDate = addDays(untrack(() => app.today), 1);
      scheduleMonth = '';
      queueMicrotask(() => dateBox?.focus());
    }
  });

  // Keep the selected row visible when moving with j/k.
  $effect(() => {
    if (selected) rowEl?.scrollIntoView({ block: 'nearest' });
  });

  const isTask = $derived(entry.type === 'task');
  const isOpenTask = $derived(isTask && entry.state === 'open');
  const label = (where) => placeLabel(where, app.today);

  // The small grey note on the right side of the row.
  const extra = $derived.by(() => {
    if (note !== null) return note;
    if (entry.movedTo) return `→ ${label(entry.movedTo.where)}`;
    if (showOrigin) return label(entry.where);
    if (entry.movedFrom) return `from ${label(entry.movedFrom.where)}`;
    return '';
  });

  const bulletTitle = $derived(
    !isTask ? entry.type
      : entry.state === 'open' ? 'Open task. Click to mark done'
      : entry.state === 'done' ? 'Done. Click to reopen'
      : entry.state
  );

  function finishEdit(save) {
    if (save) act.editText(entry, draft, isCal ? { endDate: draftEnd, repeat: draftRepeat, special: draftSpecial, inYear: draftInYear } : undefined);
    onstopedit?.();
  }

  // Leaving the edit area (not just moving between its two boxes) saves.
  function editFocusOut(e) {
    if (!e.currentTarget.contains(e.relatedTarget)) finishEdit(true);
  }

  function editKeys(e) {
    if (e.key === 'Enter') { e.preventDefault(); finishEdit(true); }
    if (e.key === 'Escape') { e.preventDefault(); finishEdit(false); }
  }

  function confirmSchedule() {
    act.schedule(entry, scheduleMonth ? null : scheduleDate, scheduleMonth || null);
    onstopschedule?.();
  }

  function scheduleKeys(e) {
    if (e.key === 'Enter') { e.preventDefault(); confirmSchedule(); }
    if (e.key === 'Escape') { e.preventDefault(); onstopschedule?.(); }
  }

  // Dragging: put the entry's id on the drag so the list it's dropped on knows what moved.
  const draggable = $derived((canReorder || act.canDrag(entry)) && !editing && !scheduling);
  let dragging = $state(false);
  function ondragstart(e) {
    e.dataTransfer.setData('application/x-bujo-entry', entry.id);
    e.dataTransfer.effectAllowed = 'move';
    dragging = true;
  }

  // Deleting: a repeating entry asks first (from here on, or every one).
  const isRepeating = $derived(repeats(entry));
  function askDelete() {
    if (isRepeating) deletingRequested = true;
    else act.remove(entry);
  }
  let deletingRequested = $state(false);
  const showDeleteChoice = $derived(deleting || deletingRequested);
  function closeDelete() {
    deletingRequested = false;
    onstopdelete?.();
  }
  // The date the occurrence on this row starts (for a multi-day repeat seen on its 3rd day, that's 2 days earlier).
  const thisOccurrence = $derived(onDate ? occurrenceStart(entry, onDate) : null);
  function deleteJustThis() {
    act.skipOccurrence(entry, thisOccurrence);
    closeDelete();
  }
  function deleteFromHere() {
    act.stopRepeating(entry, thisOccurrence ?? entry.where.slice(4));
    closeDelete();
  }
  function deleteAll() {
    act.remove(entry);
    closeDelete();
  }

  // Buttons inside the row shouldn't also count as "select this row".
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<li
  bind:this={rowEl}
  data-id={entry.id}
  class="row {entry.type} {entry.state ?? ''}"
  class:special={isSpecial(entry)}
  class:heading={entry.type === 'heading'}
  class:selected
  class:compact
  class:dragging
  class:drop-before={dropBefore}
  title={compact && extra ? extra : undefined}
  {draggable}
  {ondragstart}
  ondragend={() => (dragging = false)}
  onclick={() => onselect?.()}
>
  <span class="sig" aria-label={[entry.priority && 'priority', entry.idea && 'idea'].filter(Boolean).join(', ')}>
    {entry.priority ? '*' : ''}{entry.idea ? '!' : ''}
  </span>

  <button class="bullet" title={bulletTitle} onclick={stop(() => act.toggleDone(entry))} disabled={!isTask}>
    {checkbox && isTask && (entry.state === 'open' || entry.state === 'done') ? (entry.state === 'done' ? '☑' : '☐') : glyphFor(entry)}
  </button>

  {#if editing}
    <span class="editwrap" onfocusout={editFocusOut} onclick={(e) => e.stopPropagation()}>
      <input class="edit" bind:this={editBox} bind:value={draft} onkeydown={editKeys} aria-label="Edit entry" />
      {#if isCal}
        <label class="until">
          until
          <input type="date" bind:this={endBox} bind:value={draftEnd} min={start} onkeydown={editKeys} aria-label="Runs until (leave empty for one day)" />
        </label>
        <label class="until">
          repeats
          <select bind:value={draftRepeat} onkeydown={editKeys} disabled={entry.type === 'task'} title={entry.type === 'task' ? 'Only events and notes can repeat' : ''} aria-label="Repeats">
            <option value="">never</option>
            <option value="weekly">every week</option>
            <option value="monthly">every month</option>
            <option value="yearly">every year</option>
          </select>
        </label>
        <label class="until" title="Show it in the Year view's grid (y)">
          <input type="checkbox" bind:checked={draftInYear} onkeydown={editKeys} />
          year grid
        </label>
        <label class="until" title="Show it in blue, like a birthday (h)">
          <input type="checkbox" bind:checked={draftSpecial} onkeydown={editKeys} />
          blue
        </label>
      {/if}
    </span>
  {:else}
    <span class="text" ondblclick={() => onedit?.()}><span class:marker={highlightPriority && entry.priority}>{entry.text}</span></span>
  {/if}

  {#if showDeleteChoice}
    <span class="schedule" onclick={(e) => e.stopPropagation()}>
      <span class="ask">delete</span>
      {#if thisOccurrence}
        <button class="btn primary" onclick={deleteJustThis} title="Only this one; the rest stay">just this one</button>
      {/if}
      {#if thisOccurrence && thisOccurrence > start}
        <button class="btn" onclick={deleteFromHere} title="Keep the earlier ones">from {shortLabel(thisOccurrence)} on</button>
      {/if}
      <button class="btn" onclick={deleteAll}>every one</button>
      <button class="btn" onclick={closeDelete}>cancel</button>
    </span>
  {:else if scheduling}
    <span class="schedule" onclick={(e) => e.stopPropagation()}>
      <input type="date" bind:this={dateBox} bind:value={scheduleDate} onkeydown={scheduleKeys} oninput={() => (scheduleMonth = '')} aria-label="Schedule for" />
      <select bind:value={scheduleMonth} onkeydown={scheduleKeys} aria-label="Or a month">
        <option value="">or a month…</option>
        {#each laterMonths as m}<option value={m}>{monthLabel(m)}</option>{/each}
      </select>
      <button class="btn primary" onclick={confirmSchedule}>schedule</button>
      <button class="btn" onclick={() => onstopschedule?.()}>cancel</button>
    </span>
  {:else if !compact || note || yearToggle}
    <span class="extra">
      {#if onnoteclick}<button class="notelink" onclick={stop(onnoteclick)} title="Go to where this was written">{extra} →</button>{:else}{extra}{/if}
      {#if yearToggle && isCal && !editing}
        <button
          class="yr"
          class:on={entry.inYear}
          aria-pressed={!!entry.inYear}
          title={entry.inYear ? 'Shown in the Year grid. Click to hide (y)' : 'Show in the Year grid (y)'}
          onclick={stop(() => act.toggleInYear(entry))}
        >{entry.inYear ? '✓ year' : 'year'}</button>
      {/if}
    </span>
  {/if}

  <!-- Hover buttons (hidden where the note on the right is a link, so they don't cover it). -->
  {#if !editing && !scheduling && !showDeleteChoice && !compact && !onnoteclick}
    <span class="actions">
      {#if isOpenTask}
        <button class="btn" title="Migrate forward a day (>)" onclick={stop(() => act.migrate(entry, app.today))}>&gt;</button>
      {/if}
      {#if act.canSchedule(entry)}
        <button class="btn" title="Schedule for a date or month (<)" onclick={stop(() => onschedule?.())}>&lt;</button>
      {/if}
      {#if isCal}
        <button class="btn" title="Make it run over several days (r)" onclick={stop(() => onrange?.())}>until…</button>
      {/if}
      {#if isTask && (entry.state === 'open' || entry.state === 'cancelled')}
        <button class="btn" title="Cancel / restore (c)" onclick={stop(() => act.toggleCancel(entry))}>{entry.state === 'cancelled' ? 'restore' : 'cancel'}</button>
      {/if}
      <button class="btn" title="Delete (Delete key)" onclick={stop(askDelete)}>delete</button>
    </span>
  {/if}
</li>

<style>
  .row {
    display: grid;
    grid-template-columns: 22px 24px minmax(0, 1fr) auto;
    position: relative;
    align-items: center;
    column-gap: 4px;
    min-height: calc(var(--line) * 1.5);
    padding: 0 6px;
    margin: 0 -6px;
    border-radius: 6px;
    list-style: none;
  }
  .row.selected { background: var(--select); box-shadow: inset 2px 0 0 var(--accent); }
  .row[draggable='true'] { cursor: grab; }
  .row.dragging { opacity: 0.4; }
  .row.drop-before { box-shadow: inset 0 2px 0 var(--accent); }

  /* Week view: tighter rows, smaller text. */
  .row.compact {
    grid-template-columns: 14px 18px minmax(0, 1fr) auto;
    min-height: var(--line);
    font-size: 0.88rem;
    line-height: 1.3;
    column-gap: 2px;
    padding: 0 4px;
    margin: 0 -4px;
  }
  .row.compact .bullet { width: 18px; height: 20px; font-size: 0.85rem; }
  .row.compact .sig { font-size: 0.75rem; }
  .row.compact .text { padding: 2px 0; }
  .row.compact .schedule { grid-column: 1 / -1; flex-wrap: wrap; padding: 4px 0; }
  .notelink { background: none; border: none; padding: 0; font: inherit; color: inherit; cursor: pointer; }
  .notelink:hover { color: var(--accent); text-decoration: underline; }
  .row.compact .extra { padding-left: 6px; font-size: 0.62rem; display: flex; gap: 6px; align-items: center; }

  /* The "year" tick on Month calendar lines: always visible when on, on hover when off. */
  .yr {
    font-family: var(--font-mono);
    font-size: 0.6rem;
    line-height: 1.3;
    padding: 0 5px;
    border-radius: 4px;
    border: 1px solid var(--rule);
    background: var(--paper);
    color: var(--ink-muted);
    cursor: pointer;
    visibility: hidden;
  }
  .row:hover .yr, .row.selected .yr, .yr:focus-visible { visibility: visible; }
  .yr:hover { color: var(--accent); border-color: var(--accent); }
  .yr.on { visibility: visible; color: var(--accent); border-color: var(--accent); background: var(--select-solid); }
  .row.compact .editwrap { grid-column: 3 / -1; }

  .sig { font-family: var(--font-mono); color: var(--accent); font-weight: 500; text-align: center; font-size: 0.9rem; }

  .bullet {
    font-family: var(--font-mono);
    background: none;
    border: none;
    padding: 0;
    width: 24px;
    height: 24px;
    border-radius: 4px;
    cursor: pointer;
    color: var(--ink);
    font-size: 1rem;
  }
  .bullet:hover:not(:disabled) { background: var(--select); }
  .bullet:disabled { cursor: default; opacity: 1; }

  .text { min-width: 0; overflow-wrap: anywhere; padding: 4px 0; }
  .note .text { color: var(--ink-soft); }

  /* Subheads in lists: the handwritten heading face, no bullet, a little space above. */
  .row.heading { margin-top: calc(var(--line) * 0.5); }
  .row.heading .bullet, .row.heading .sig { visibility: hidden; }
  .row.heading .text { font-family: var(--font-head); font-weight: 600; font-size: 1.4rem; line-height: 1.25; }
  .row.heading .text > span { background-image: linear-gradient(100deg, transparent 0.1em, var(--highlighter) 0.25em, var(--highlighter) calc(100% - 0.2em), transparent 100%); background-repeat: no-repeat; background-size: 100% 45%; background-position: 0 85%; }
  .special .text, .special .bullet { color: var(--ink-special); } /* birthdays and holidays in blue */
  .done .text, .migrated .text, .scheduled .text,
  .migrated .bullet, .scheduled .bullet { color: var(--ink-muted); }
  .cancelled .text { text-decoration: line-through; color: var(--ink-muted); }

  .editwrap { display: flex; gap: 8px; align-items: center; min-width: 0; flex-wrap: wrap; }
  .until { display: flex; gap: 4px; align-items: center; font-family: var(--font-mono); font-size: 0.7rem; color: var(--ink-muted); }
  .ask { font-family: var(--font-mono); font-size: 0.7rem; color: var(--ink-muted); }
  .until select {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    padding: 1px 2px;
    border: 1px solid var(--rule);
    border-radius: 4px;
    background: var(--surface);
    color: var(--ink);
  }
  .until input {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    padding: 1px 4px;
    border: 1px solid var(--rule);
    border-radius: 4px;
    background: var(--surface);
    color: var(--ink);
  }
  .edit {
    flex: 1;
    font: inherit;
    color: inherit;
    border: none;
    border-bottom: 1px solid var(--accent);
    background: transparent;
    padding: 4px 0;
    outline: none;
    min-width: 0;
  }

  .extra { font-family: var(--font-mono); font-size: 0.7rem; color: var(--ink-muted); white-space: nowrap; padding-left: 8px; }

  /* Action buttons float over the right end of the row on hover, so the
     grey notes on the right line up on every row. */
  .actions {
    position: absolute;
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    gap: 4px;
    padding-left: 12px;
    background: linear-gradient(to right, transparent, var(--paper) 12px);
    visibility: hidden;
  }
  .row.selected .actions { background: linear-gradient(to right, transparent, var(--select-solid) 12px); }
  .row:hover .actions, .row.selected .actions { visibility: visible; }

  .schedule { display: flex; gap: 6px; align-items: center; padding-left: 8px; }
  .schedule select {
    font-family: var(--font-mono);
    font-size: 0.75rem;
    padding: 2px 4px;
    border: 1px solid var(--rule);
    border-radius: 5px;
    background: var(--surface);
    color: var(--ink);
  }
  .schedule input {
    font-family: var(--font-mono);
    font-size: 0.75rem;
    padding: 2px 6px;
    border: 1px solid var(--accent);
    border-radius: 5px;
    background: var(--surface);
    color: var(--ink);
  }
</style>
