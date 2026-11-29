<!--
  The Week view: a 7-day spread, Monday to Sunday, laid out like an open
  notebook (Mon–Thu on top, Fri–Sun below). The eighth box is a small
  month calendar for jumping around (see MiniCalendar.svelte).

  On the right, "Unscheduled": tasks that don't belong to a day yet. It's
  one list shared by every week, so things wait there until you drag them
  onto a day (or drag a day's task back into it).

  - Type into any day's line to add to that day.
  - Drag entries between days (or up and down within one).
  - Click a day's name to open it in the Day view.
  - [ and ] go to the previous / next week, t jumps to this week.
-->
<script>
  import { liveQuery } from 'dexie';
  import { db, dayWhere, BACKLOG } from '../lib/db.js';
  import { addDays, weekDays, weekNumber, weekRangeLabel, longParts } from '../lib/dates.js';
  import { app, isTyping, overlayOpen } from '../lib/app.svelte.js';
  import { entriesBetween, calendarBetween } from '../lib/queries.js';
  import { covers, calendarNote } from '../lib/spans.js';
  import { EntrySelection } from '../lib/selection.svelte.js';
  import DropList from './DropList.svelte';
  import NewEntry from './NewEntry.svelte';
  import PageHeader from './PageHeader.svelte';
  import MiniCalendar from './MiniCalendar.svelte';
  import { dropZone } from '../lib/dropzone.js';

  const days = $derived(weekDays(app.viewDate));
  const isThisWeek = $derived(days.includes(app.today));

  let dayEntries = $state([]); // every entry on the 7 day pages
  let calEntries = $state([]); // every calendar line for the 7 dates

  // One query for the whole week (cheaper than seven).
  $effect(() => {
    const [first, last] = [days[0], days[6]];
    const sub = liveQuery(() => entriesBetween(dayWhere(first), dayWhere(last))).subscribe((v) => (dayEntries = v));
    return () => sub.unsubscribe();
  });

  $effect(() => {
    const [first, last] = [days[0], days[6]];
    const sub = liveQuery(() => calendarBetween(first, last)).subscribe((v) => (calEntries = v));
    return () => sub.unsubscribe();
  });


  // The unscheduled list.
  let backlog = $state([]);
  $effect(() => {
    const sub = liveQuery(() => db.entries.where('where').equals(BACKLOG).sortBy('order')).subscribe((v) => (backlog = v));
    return () => sub.unsubscribe();
  });

  // Split the week's entries into one list per day.
  const byDay = $derived(
    Object.fromEntries(days.map((d) => [d, {
      cal: calEntries.filter((e) => covers(e, d)),
      log: dayEntries.filter((e) => e.where === dayWhere(d)),
    }]))
  );

  // ── Selection and keyboard ─────────────────────────────────────────────
  const sel = new EntrySelection(() => [...days.flatMap((d) => [...byDay[d].cal, ...byDay[d].log]), ...backlog]);

  $effect(() => {
    days[0];
    sel.clear();
  });

  // Coming from search: select the entry once it has loaded.
  $effect(() => {
    if (app.focusId && sel.rows().some((e) => e.id === app.focusId)) {
      sel.selectedId = app.focusId;
      app.focusId = null;
    }
  });

  const go = (n) => (app.viewDate = addDays(app.viewDate, 7 * n));
  const goToday = () => (app.viewDate = app.today);

  function openDay(d) {
    app.viewDate = d;
    app.dayMode = 'day';
  }

  function onkeydown(e) {
    if (app.tab !== 'day' || app.dayMode !== 'week' || overlayOpen()) return;
    if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case '[': go(-1); return;
      case ']': go(1); return;
      case 't': goToday(); return;
    }
    sel.handleKey(e);
  }

  const dayName = (d) => {
    const p = longParts(d);
    return { short: p.weekday.slice(0, 3), num: p.day };
  };
</script>

<!-- Clicking empty space deselects (see EntrySelection.clickAway). -->
<svelte:window {onkeydown} onclick={(e) => sel.clickAway(e)} />

<section class="week">
  <PageHeader unit="week" onprev={() => go(-1)} ontoday={goToday} onnext={() => go(1)} isCurrent={isThisWeek}>
    <span class="hl">{weekRangeLabel(app.viewDate)}</span>
    <span class="wk">week {weekNumber(app.viewDate)}</span>
  </PageHeader>

  <div class="layout">
  <div class="spread">
    {#each days as d (d)}
      {@const name = dayName(d)}
      <div class="box" class:today={d === app.today} class:past={d < app.today}>
        <button class="dayname" onclick={() => openDay(d)} title="Open this day">
          <span class="num" class:hl={d === app.today}>{name.num}</span> {name.short}
        </button>
        {#if byDay[d].cal.length}
          <DropList entries={byDay[d].cal} selection={sel} compact={true} noteFor={(e) => calendarNote(e, d, { short: true })} onDate={d} />
        {/if}
        <div class="fill">
          <DropList entries={byDay[d].log} where={dayWhere(d)} selection={sel} compact={true} />
        </div>
        <NewEntry where={dayWhere(d)} placeholder="add…" compact={true} />
      </div>
    {/each}

    <div class="box calendar">
      <MiniCalendar />
    </div>
  </div>

  <!-- The add line follows the list (as on the Month page); the whole column accepts drops. -->
  <aside class="unscheduled" use:dropZone={() => ({ where: BACKLOG, siblings: backlog })}>
    <h2 class="label hl">Unscheduled</h2>
    <DropList entries={backlog} where={BACKLOG} selection={sel} compact={true} />
    <NewEntry where={BACKLOG} placeholder="add a task…" compact={true} />
    {#if !backlog.length}
      <p class="hint">Tasks without a day yet. Add them here, then drag them onto a day.</p>
    {/if}
  </aside>
  </div>
</section>

<style>
  .week { display: grid; gap: var(--line); }
  .wk { font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); margin-left: 14px; font-weight: 400; }

  /* Two rows of four boxes, like an open notebook spread. */
  /* The 4×2 spread, with the unscheduled column beside it. */
  .layout { display: grid; grid-template-columns: minmax(0, 1fr) 240px; gap: 18px; align-items: start; }
  .unscheduled {
    position: sticky;
    top: 72px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-height: calc(var(--line) * 22 + 14px);
    padding: 8px 12px 6px;
    border: 1px dashed var(--rule);
    border-radius: 8px;
    background: var(--paper-glass);
  }
  .unscheduled:global(.drop-over) { border-color: var(--accent); }
  .unscheduled .hint { margin: 4px 0 0; color: var(--ink-muted); font-size: 0.82rem; line-height: 1.35; }
  .unscheduled .label { font-family: var(--font-head); font-weight: 600; font-size: 1.35rem; line-height: 1.3; margin: 0 0 4px; align-self: flex-start; }
  .spread {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-auto-rows: minmax(calc(var(--line) * 11), auto);
    gap: 14px;
  }

  .box {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    padding: 8px 10px 6px;
    border: 1px solid var(--rule);
    border-radius: 8px;
    background: var(--paper-glass); /* the paper, slightly see-through so the dots show faintly */
  }
  .box.today { border-color: var(--accent); }
  .box.calendar { background: var(--paper); border-style: dashed; } /* solid, so the dots don't sit behind the dates */

  .dayname {
    align-self: flex-start;
    background: none;
    border: none;
    padding: 0 2px;
    cursor: pointer;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    color: var(--ink-muted);
    text-transform: lowercase;
    margin-bottom: 4px;
  }
  .dayname:hover { color: var(--accent); }
  .dayname .num { font-family: var(--font-head); font-size: 1.5rem; font-weight: 600; color: var(--ink); text-transform: none; }
  .today .dayname .num { color: var(--accent); }
  .past .dayname .num { color: var(--ink-muted); }

  /* The day's list grows to fill the box, so you can drop anywhere in it. */
  .fill { flex: 1; display: flex; flex-direction: column; }
  .fill :global(.list) { flex: 1; }
</style>
