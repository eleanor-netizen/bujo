<!--
  The Day view: one day's rapid log.

  From top to bottom:
    • the date heading, with ‹ today › arrows and the Day / Week toggle
    • anything written for this date on the monthly calendar page (phase 3)
    • the day's entries, in the order you added them
    • the line for typing a new entry
    • (today only) "Still open from earlier": every open task from past
      days, however old. They are shown, never moved automatically.

  Keyboard (when you're not typing): j/k or ↓/↑ move, x done, c cancel,
  > migrate, < schedule, Enter edit, Delete delete, and more. Press ? for all.
-->
<script>
  import { liveQuery } from 'dexie';
  import { db, dayWhere, calWhere } from '../lib/db.js';
  import { addDays, longParts } from '../lib/dates.js';
  import { app, isTyping } from '../lib/app.svelte.js';
  import * as act from '../lib/actions.js';
  import EntryRow from './EntryRow.svelte';
  import NewEntry from './NewEntry.svelte';

  let entries = $state([]);
  let calendar = $state([]);
  let carried = $state([]);

  let selectedId = $state(null);
  let editingId = $state(null);
  let schedulingId = $state(null);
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

  $effect(() => {
    const where = calWhere(app.viewDate);
    const sub = liveQuery(() => db.entries.where('where').equals(where).sortBy('order')).subscribe((v) => (calendar = v));
    return () => sub.unsubscribe();
  });

  $effect(() => {
    if (!isToday) {
      carried = [];
      return;
    }
    // All open tasks on day pages dated before today, oldest first.
    // ("day:" sorts before every "day:YYYY-MM-DD", and the upper bound is
    // excluded, so today itself isn't included.)
    const upper = dayWhere(app.today);
    const sub = liveQuery(async () => {
      const rows = await db.entries.where('[state+where]').between(['open', 'day:'], ['open', upper]).toArray();
      return rows.sort((a, b) => a.where.localeCompare(b.where) || a.order - b.order);
    }).subscribe((v) => (carried = v));
    return () => sub.unsubscribe();
  });

  // Every row in on-screen order, for moving up and down with the keyboard.
  const allRows = $derived([...calendar, ...entries, ...carried]);
  const selected = $derived(allRows.find((e) => e.id === selectedId) ?? null);

  // Changing day clears the selection.
  $effect(() => {
    app.viewDate;
    selectedId = editingId = schedulingId = null;
  });

  // ── Navigation ──────────────────────────────────────────────────────────
  const go = (n) => (app.viewDate = addDays(app.viewDate, n));
  const goToday = () => (app.viewDate = app.today);

  function move(step) {
    if (!allRows.length) return;
    const i = allRows.findIndex((e) => e.id === selectedId);
    const next = i === -1 ? (step > 0 ? 0 : allRows.length - 1) : Math.min(allRows.length - 1, Math.max(0, i + step));
    selectedId = allRows[next].id;
  }

  /** Before something disappears from the list, move the selection to its neighbour. */
  function selectNeighbour() {
    const i = allRows.findIndex((e) => e.id === selectedId);
    const neighbour = allRows[i + 1] ?? allRows[i - 1];
    selectedId = neighbour?.id ?? null;
  }

  function leaveNewEntry() {
    if (allRows.length) selectedId = (entries.at(-1) ?? allRows.at(-1)).id;
  }

  // ── Keyboard shortcuts ─────────────────────────────────────────────────
  function onkeydown(e) {
    if (app.tab !== 'day' || app.quickAddOpen || app.helpOpen) return;
    if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;

    // Keys that work with or without a selected entry.
    switch (e.key) {
      case 'j': case 'ArrowDown': e.preventDefault(); move(1); return;
      case 'k': case 'ArrowUp': e.preventDefault(); move(-1); return;
      case '[': go(-1); return;
      case ']': go(1); return;
      case 't': goToday(); return;
      case 'n': case 'a': e.preventDefault(); selectedId = null; newEntry?.focus(); return;
      case 'Escape': selectedId = null; return;
    }

    const entry = selected;
    if (!entry) return;
    switch (e.key) {
      case 'x': act.toggleDone(entry); break;
      case 'c': act.toggleCancel(entry); break;
      case '>': selectNeighbourIfLeaving(entry); act.migrate(entry, app.today); break;
      case '<': if (entry.type === 'task' && entry.state === 'open') schedulingId = entry.id; break;
      case '*': act.togglePriority(entry); break;
      case '!': act.toggleIdea(entry); break;
      case '.': act.changeType(entry, 'task'); break;
      case 'o': act.changeType(entry, 'event'); break;
      case '-': act.changeType(entry, 'note'); break;
      case 'Enter': e.preventDefault(); editingId = entry.id; break;
      case 'Delete': case 'Backspace': e.preventDefault(); selectNeighbour(); act.remove(entry); break;
      default: return;
    }
  }

  /** A carried-over task leaves the "earlier" list once migrated, so move the selection along first. */
  function selectNeighbourIfLeaving(entry) {
    if (carried.some((c) => c.id === entry.id)) selectNeighbour();
  }

  function rowProps(entry) {
    return {
      entry,
      selected: entry.id === selectedId,
      editing: entry.id === editingId,
      scheduling: entry.id === schedulingId,
      onselect: () => (selectedId = entry.id),
      onedit: () => { selectedId = entry.id; editingId = entry.id; },
      onschedule: () => { selectedId = entry.id; schedulingId = entry.id; },
      onstopedit: () => (editingId = null),
      onstopschedule: () => (schedulingId = null),
    };
  }

  const emptyMessage = $derived(
    isToday ? 'A fresh page. Start typing below, or press / from anywhere.'
      : app.viewDate < app.today ? 'Nothing was logged on this day.'
      : 'Nothing planned for this day yet.'
  );
</script>

<svelte:window {onkeydown} />

<section class="day">
  <header class="head">
    <h1 class="date">
      <span class="hl"><span class="num">{parts.day}</span> {parts.weekday}, {parts.month}</span>
      {#if parts.year !== new Date().getFullYear()}<span class="year">{parts.year}</span>{/if}
    </h1>
    <nav class="nav" aria-label="Choose day">
      <button class="btn" onclick={() => go(-1)} title="Previous day ([)">‹</button>
      <button class="btn" class:primary={!isToday} onclick={goToday} title="Jump to today (t)">today</button>
      <button class="btn" onclick={() => go(1)} title="Next day (])">›</button>
      <span class="toggle">
        <button class="btn primary" aria-pressed="true">day</button>
        <button class="btn" disabled title="The week spread comes in phase 2">week</button>
      </span>
    </nav>
  </header>

  {#if calendar.length}
    <div class="group">
      <h2 class="label hl">From the calendar</h2>
      <ul class="list">
        {#each calendar as entry (entry.id)}<EntryRow {...rowProps(entry)} />{/each}
      </ul>
    </div>
  {/if}

  <div class="group">
    {#if entries.length}
      <ul class="list">
        {#each entries as entry (entry.id)}<EntryRow {...rowProps(entry)} />{/each}
      </ul>
    {:else if !calendar.length}
      <p class="empty">{emptyMessage}</p>
    {/if}
    <NewEntry bind:this={newEntry} where={dayWhere(app.viewDate)} onleave={leaveNewEntry} autofocus={true} />
  </div>

  {#if carried.length}
    <div class="group">
      <h2 class="label hl">Still open from earlier</h2>
      <ul class="list">
        {#each carried as entry (entry.id)}<EntryRow {...rowProps(entry)} showOrigin={true} />{/each}
      </ul>
    </div>
  {/if}
</section>

<style>
  .day { display: grid; gap: var(--line); }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
  .date { margin: 0; font-family: var(--font-head); font-weight: 600; font-size: 2.4rem; line-height: 1.1; }
  .num { color: var(--accent); }
  .year { font-family: var(--font-mono); font-size: 0.8rem; color: var(--ink-muted); margin-left: 12px; font-weight: 400; }
  .nav { display: flex; gap: 6px; align-items: center; }
  .toggle { display: flex; gap: 4px; margin-left: 10px; }
  .group { display: grid; gap: 4px; }
  .list { margin: 0; padding: 0; display: grid; }
  .label { font-family: var(--font-head); font-weight: 600; font-size: 1.5rem; line-height: 1.3; margin: 0; justify-self: start; }
  .empty { margin: 0; color: var(--ink-muted); }
</style>
