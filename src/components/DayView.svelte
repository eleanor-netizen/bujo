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
  import { db, dayWhere } from '../lib/db.js';
  import { addDays, longParts } from '../lib/dates.js';
  import { app, isTyping, overlayOpen } from '../lib/app.svelte.js';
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

  // ── Selection and keyboard ─────────────────────────────────────────────
  const sel = new EntrySelection(
    () => [...calendar, ...entries, ...carried], // on-screen order
    (entry) => carried.some((c) => c.id === entry.id), // migrated "earlier" tasks leave the view
  );

  // Changing day clears the selection.
  $effect(() => {
    app.viewDate;
    sel.clear();
  });

  // Coming from search: select the entry once it has loaded.
  $effect(() => {
    if (app.focusId && [...calendar, ...entries, ...carried].some((e) => e.id === app.focusId)) {
      sel.selectedId = app.focusId;
      app.focusId = null;
    }
  });

  const go = (n) => (app.viewDate = addDays(app.viewDate, n));
  const goToday = () => (app.viewDate = app.today);

  function leaveNewEntry() {
    const last = entries.at(-1) ?? calendar.at(-1) ?? carried[0];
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

  {#if calendar.length}
    <div class="group">
      <h2 class="label hl">From the calendar</h2>
      <DropList entries={calendar} selection={sel} noteFor={calNote} onDate={app.viewDate} />
    </div>
  {/if}

  <div class="group">
    <h2 class="label hl">{isToday ? "Today's log" : 'Daily log'}</h2>
    {#if !entries.length && !calendar.length}
      <p class="empty">{emptyMessage}</p>
    {/if}
    <DropList {entries} where={dayWhere(app.viewDate)} selection={sel} />
    <!-- Start with the cursor on the new-entry line, unless we came from search to look at a specific entry. -->
    <NewEntry bind:this={newEntry} where={dayWhere(app.viewDate)} onleave={leaveNewEntry} autofocus={!app.focusId} />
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
  .label { font-family: var(--font-head); font-weight: 600; font-size: 1.5rem; line-height: 1.3; margin: 0; justify-self: start; }
  .labelrow { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .empty { margin: 0; color: var(--ink-muted); }
</style>
