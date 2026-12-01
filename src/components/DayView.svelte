<!--
  The Day view: one day's rapid log.

  From top to bottom:
    • the date heading, with ‹ today › arrows and the day / week switch
    • anything written for this date on the monthly calendar page (phase 3)
    • the day's entries, in the order you added them (drag to reorder)
    • the line for typing a new entry
    • (today only) "Still open from earlier": every open task from past
      days, however old. They are shown, never moved automatically.
      Drag one up into today to migrate it.

  Keyboard (when you're not typing): j/k or ↓/↑ move, x done, c cancel,
  > migrate, < schedule, Enter edit, Delete delete, and more. Press ? for all.
-->
<script>
  import { liveQuery } from 'dexie';
  import { db, dayWhere, MEAL_SLOTS, mealWhere, getSetting, setSetting } from '../lib/db.js';
  import { pushUndo } from '../lib/undo.svelte.js';
  import { addDays, longParts } from '../lib/dates.js';
  import { app, isTyping, overlayOpen, openMeals } from '../lib/app.svelte.js';
  import { openBefore, calendarBetween } from '../lib/queries.js';
  import { covers, calendarNote } from '../lib/spans.js';
  import { EntrySelection } from '../lib/selection.svelte.js';
  import DropList from './DropList.svelte';
  import NewEntry from './NewEntry.svelte';
  import PageHeader from './PageHeader.svelte';

  let entries = $state([]);
  let calendar = $state([]);
  let carried = $state([]);
  let newEntry = $state();

  const isToday = $derived(app.viewDate === app.today);
  const parts = $derived(longParts(app.viewDate));

  // ── Live data ───────────────────────────────────────────────────────────
  // liveQuery re-runs automatically whenever the data changes, in this tab
  // or in another open tab, so the page is always up to date.

  $effect(() => {
    const where = dayWhere(app.viewDate);
    const sub = liveQuery(() => db.entries.where('where').equals(where).sortBy('order')).subscribe((v) => (entries = v));
    return () => sub.unsubscribe();
  });

  // Calendar lines for this date, including multi-day ones that started earlier.
  $effect(() => {
    const d = app.viewDate;
    const sub = liveQuery(async () => (await calendarBetween(d, d)).filter((e) => covers(e, d))).subscribe((v) => (calendar = v));
    return () => sub.unsubscribe();
  });
  const calNote = (e) => calendarNote(e, app.viewDate);

  $effect(() => {
    if (!isToday) {
      carried = [];
      return;
    }
    const today = app.today;
    const sub = liveQuery(() => openBefore(today)).subscribe((v) => (carried = v));
    return () => sub.unsubscribe();
  });

  // This day's meals, for the quiet line under the date.
  let dayMeals = $state([]);
  $effect(() => {
    const d = app.viewDate;
    const sub = liveQuery(() => db.entries.where('where').between(`meal:${d}:`, `meal:${d}:~`).sortBy('order')).subscribe((v) => (dayMeals = v));
    return () => sub.unsubscribe();
  });
  const mealsIn = (slot) => dayMeals.filter((m) => m.where === mealWhere(app.viewDate, slot));

  // ── Selection and keyboard ─────────────────────────────────────────────
  // The day's entries, sorted into the page's sections (display only: they
  // all still live on this day, so an event typed here isn't added to the
  // monthly calendar).
  const isNoteLike = (e) => e.type === 'note' || (e.idea && e.type !== 'event');

  // The order of the "From the calendar" section, set by dragging. It's
  // saved for this day only (a list of entry ids), so rearranging a
  // repeating or multi-day event here doesn't reshuffle it on other days
  // or on the Month page. Anything not in the saved order goes at the end.
  let eventOrder = $state([]);
  $effect(() => {
    const key = `eventOrder:${app.viewDate}`;
    const sub = liveQuery(() => getSetting(key, [])).subscribe((v) => (eventOrder = v || []));
    return () => sub.unsubscribe();
  });
  const dayEvents = $derived(entries.filter((e) => e.type === 'event'));
  const dayNotes = $derived(entries.filter((e) => e.type !== 'event' && isNoteLike(e)));
  const dayTasks = $derived(entries.filter((e) => e.type !== 'event' && !isNoteLike(e)));
  const events = $derived.by(() => {
    const all = [...calendar, ...dayEvents];
    const pos = (e) => { const i = eventOrder.indexOf(e.id); return i === -1 ? Infinity : i; };
    return all.map((e, i) => ({ e, i })).sort((a, b) => pos(a.e) - pos(b.e) || a.i - b.i).map((x) => x.e);
  });

  async function reorderEvents(id, beforeId) {
    const key = `eventOrder:${app.viewDate}`;
    const before = eventOrder;
    const ids = events.map((e) => e.id).filter((x) => x !== id);
    const at = beforeId ? ids.indexOf(beforeId) : -1;
    ids.splice(at === -1 ? ids.length : at, 0, id);
    await setSetting(key, ids);
    pushUndo('Reordered', () => setSetting(key, before), { silent: true });
  }
  const eventNote = (e) => (e.where.startsWith('cal:') ? calNote(e) : null);
  let notesLine = $state();

  const sel = new EntrySelection(
    () => [...events, ...dayTasks, ...dayNotes, ...carried], // on-screen order
    (entry) => carried.some((c) => c.id === entry.id), // migrated "earlier" tasks leave the view
  );

  // Changing day clears the selection.
  $effect(() => {
    app.viewDate;
    sel.clear();
  });

  // Coming from search: select the entry once it has loaded.
  $effect(() => {
    if (app.focusId && sel.rows().some((e) => e.id === app.focusId)) {
      sel.selectedId = app.focusId;
      app.focusId = null;
    }
  });

  const go = (n) => (app.viewDate = addDays(app.viewDate, n));
  const goToday = () => (app.viewDate = app.today);

  function leaveNewEntry() {
    const last = dayTasks.at(-1) ?? dayEvents.at(-1) ?? calendar.at(-1) ?? dayNotes[0] ?? carried[0];
    if (last) sel.selectedId = last.id;
  }

  function onkeydown(e) {
    if (app.tab !== 'day' || app.dayMode !== 'day' || overlayOpen()) return;
    if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case '[': go(-1); return;
      case ']': go(1); return;
      case 't': goToday(); return;
      case 'n': case 'a': e.preventDefault(); sel.selectedId = null; newEntry?.focus(); return;
    }
    sel.handleKey(e);
  }

  const emptyMessage = $derived(
    isToday ? 'A fresh page. Start typing below, or press / from anywhere.'
      : app.viewDate < app.today ? 'Nothing was logged on this day.'
      : 'Nothing planned for this day yet.'
  );
</script>

<!-- Clicking empty space deselects (see EntrySelection.clickAway). -->
<svelte:window {onkeydown} onclick={(e) => sel.clickAway(e)} />

<section class="day">
  <PageHeader unit="day" onprev={() => go(-1)} ontoday={goToday} onnext={() => go(1)} isCurrent={isToday}>
    <span class="hl"><span class="num">{parts.day}</span> {parts.weekday}, {parts.month}</span>
    {#if parts.year !== new Date().getFullYear()}<span class="year">{parts.year}</span>{/if}
  </PageHeader>

  <!-- What's planned to eat today, from the Meals tab (click to open it). -->
  {#if dayMeals.length}
    <button class="meals" onclick={() => openMeals(app.viewDate)} title="Open the Meals tab">
      <span class="mlabel">meals</span>
      {#each MEAL_SLOTS.filter((s) => mealsIn(s).length) as s, i}
        {#if i}<span class="dot">·</span>{/if}
        <span class="mslot">{s === 'snacks' ? 'S' : s[0].toUpperCase()}</span>
        <span class="mtext">{mealsIn(s).map((m) => m.text).join(', ')}</span>
      {/each}
    </button>
  {/if}

  <!-- Events: lines from the monthly calendar, then events added to this day. -->
  {#if calendar.length || dayEvents.length}
    <div class="group">
      <h2 class="label hl">From the calendar</h2>
      <!-- Drag to rearrange (this day only). -->
      <DropList entries={events} selection={sel} noteFor={eventNote} onDate={app.viewDate} onreorder={reorderEvents} />
    </div>
  {/if}

  <!-- Tasks. (Type "o " for an event or "- " for a note here too: it goes to its own section.) -->
  <div class="group">
    <h2 class="label hl">{isToday ? "Today's log" : 'Daily log'}</h2>
    {#if !entries.length && !calendar.length}
      <p class="empty">{emptyMessage}</p>
    {/if}
    <DropList entries={dayTasks} where={dayWhere(app.viewDate)} selection={sel} />
    <!-- Start with the cursor on the new-entry line, unless we came from search to look at a specific entry. -->
    <NewEntry bind:this={newEntry} where={dayWhere(app.viewDate)} onleave={leaveNewEntry} autofocus={!app.focusId} />
  </div>

  <!-- Notes and ideas (anything marked !, except events). -->
  <div class="group">
    <h2 class="label hl">Notes</h2>
    <DropList entries={dayNotes} where={dayWhere(app.viewDate)} selection={sel} />
    <NewEntry bind:this={notesLine} where={dayWhere(app.viewDate)} defaultType="note" placeholder="Add a note…" onleave={leaveNewEntry} />
  </div>

  {#if carried.length}
    <div class="group">
      <div class="labelrow">
        <h2 class="label hl">Still open from earlier</h2>
        <button class="btn" onclick={() => (app.migrationOpen = true)} title="Decide on each one, one at a time">migrate…</button>
      </div>
      <DropList entries={carried} selection={sel} showOrigin={true} />
    </div>
  {/if}
</section>

<style>
  .day { display: grid; gap: var(--line); }
  .num { color: var(--accent); }
  .year { font-family: var(--font-mono); font-size: 0.8rem; color: var(--ink-muted); margin-left: 12px; font-weight: 400; }
  .group { display: grid; gap: 4px; }
  .meals {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 6px;
    align-items: baseline;
    justify-self: start;
    background: none;
    border: none;
    padding: 0;
    margin-top: calc(var(--line) * -0.5);
    text-align: left;
    cursor: pointer;
    color: var(--ink-soft);
    font-size: 0.9rem;
  }
  .meals:hover .mtext { color: var(--ink); }
  .mlabel { font-family: var(--font-mono); font-size: 0.68rem; color: var(--ink-muted); text-transform: uppercase; letter-spacing: 0.08em; margin-right: 4px; }
  .mslot { font-family: var(--font-mono); font-size: 0.68rem; color: var(--accent); }
  .dot { color: var(--ink-muted); }
  .label { font-family: var(--font-head); font-weight: 600; font-size: 1.5rem; line-height: 1.3; margin: 0; justify-self: start; }
  .labelrow { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .empty { margin: 0; color: var(--ink-muted); }
</style>
