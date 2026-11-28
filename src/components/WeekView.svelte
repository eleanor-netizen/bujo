<!--
  The Week view: a 7-day spread, Monday to Sunday, laid out like an open
  notebook (Mon–Thu on top, Fri–Sun below). The eighth box holds
  "Still open from earlier", so you can drag old tasks onto a day while you plan.

  - Type into any day's line to add to that day.
  - Drag entries between days (or up and down within one).
  - Click a day's name to open it in the Day view.
  - [ and ] go to the previous / next week, t jumps to this week.
-->
<script>
  import { liveQuery } from 'dexie';
  import { dayWhere, calWhere } from '../lib/db.js';
  import { addDays, weekDays, weekNumber, weekRangeLabel, longParts } from '../lib/dates.js';
  import { app, isTyping, overlayOpen } from '../lib/app.svelte.js';
  import { openBefore, entriesBetween } from '../lib/queries.js';
  import { EntrySelection } from '../lib/selection.svelte.js';
  import DropList from './DropList.svelte';
  import NewEntry from './NewEntry.svelte';
  import PageHeader from './PageHeader.svelte';

  const days = $derived(weekDays(app.viewDate));
  const isThisWeek = $derived(days.includes(app.today));

  let dayEntries = $state([]); // every entry on the 7 day pages
  let calEntries = $state([]); // every calendar line for the 7 dates
  let carried = $state([]);

  // One query for the whole week (cheaper than seven).
  $effect(() => {
    const [first, last] = [days[0], days[6]];
    const sub = liveQuery(() => entriesBetween(dayWhere(first), dayWhere(last))).subscribe((v) => (dayEntries = v));
    return () => sub.unsubscribe();
  });

  $effect(() => {
    const [first, last] = [days[0], days[6]];
    const sub = liveQuery(() => entriesBetween(calWhere(first), calWhere(last))).subscribe((v) => (calEntries = v));
    return () => sub.unsubscribe();
  });

  $effect(() => {
    const today = app.today;
    const sub = liveQuery(() => openBefore(today)).subscribe((v) => (carried = v));
    return () => sub.unsubscribe();
  });

  // Split the week's entries into one list per day.
  const byDay = $derived(
    Object.fromEntries(days.map((d) => [d, {
      cal: calEntries.filter((e) => e.where === calWhere(d)),
      log: dayEntries.filter((e) => e.where === dayWhere(d)),
    }]))
  );

  // ── Selection and keyboard ─────────────────────────────────────────────
  const sel = new EntrySelection(
    () => [...days.flatMap((d) => [...byDay[d].cal, ...byDay[d].log]), ...carried],
    (entry) => carried.some((c) => c.id === entry.id),
  );

  $effect(() => {
    days[0];
    sel.clear();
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

<svelte:window {onkeydown} />

<section class="week">
  <PageHeader unit="week" onprev={() => go(-1)} ontoday={goToday} onnext={() => go(1)} isCurrent={isThisWeek}>
    <span class="hl">{weekRangeLabel(app.viewDate)}</span>
    <span class="wk">week {weekNumber(app.viewDate)}</span>
  </PageHeader>

  <div class="spread">
    {#each days as d (d)}
      {@const name = dayName(d)}
      <div class="box" class:today={d === app.today} class:past={d < app.today}>
        <button class="dayname" onclick={() => openDay(d)} title="Open this day">
          <span class="num" class:hl={d === app.today}>{name.num}</span> {name.short}
        </button>
        {#if byDay[d].cal.length}
          <DropList entries={byDay[d].cal} selection={sel} compact={true} />
        {/if}
        <div class="fill">
          <DropList entries={byDay[d].log} where={dayWhere(d)} selection={sel} compact={true} />
        </div>
        <NewEntry where={dayWhere(d)} placeholder="add…" compact={true} />
      </div>
    {/each}

    <div class="box carried">
      <span class="dayname label">Still open from earlier</span>
      <div class="fill">
        <DropList entries={carried} selection={sel} compact={true} showOrigin={true} emptyHint="Nothing left open. Nice and clear." />
      </div>
    </div>
  </div>
</section>

<style>
  .week { display: grid; gap: var(--line); }
  .wk { font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); margin-left: 14px; font-weight: 400; }

  /* Two rows of four boxes, like an open notebook spread. */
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
  .box.carried { background: transparent; border-style: dashed; }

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
  .dayname.label { font-family: var(--font-head); font-size: 1.25rem; font-weight: 600; color: var(--ink); text-transform: none; cursor: default; }

  /* The day's list grows to fill the box, so you can drop anywhere in it. */
  .fill { flex: 1; display: flex; flex-direction: column; }
  .fill :global(.list) { flex: 1; }
</style>
