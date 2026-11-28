<!--
  A small month calendar for the Week view's eighth box.

  - Click a date to open that day.
  - Click a week number (left column) to show that week.
  - ‹ › flip months; it starts on the month of the week you're looking at.
  - A dot marks days that have entries. Today is highlighted; the week
    on screen is shaded.
  - Drag an entry onto a date to move it there.
-->
<script>
  import { liveQuery } from 'dexie';
  import { db, dayWhere, dateOfWhere } from '../lib/db.js';
  import { app } from '../lib/app.svelte.js';
  import { monthGrid, monthLabel, addMonths, addDays, weekNumber, mondayOf } from '../lib/dates.js';
  import { entriesBetween } from '../lib/queries.js';
  import * as act from '../lib/actions.js';

  // The month being shown. Follows the week on screen (using its Thursday,
  // so a week spanning two months counts as the month most of it is in),
  // until you flip months with ‹ ›.
  let shown = $state('');
  $effect(() => {
    shown = addDays(mondayOf(app.viewDate), 3).slice(0, 7);
  });

  const weeks = $derived(shown ? monthGrid(shown) : []);
  const viewMonday = $derived(mondayOf(app.viewDate));

  // Which days in the grid have entries (just their date keys).
  let busy = $state(new Set());
  $effect(() => {
    if (!weeks.length) return;
    const from = dayWhere(weeks[0][0]);
    const to = dayWhere(weeks.at(-1)[6]);
    const sub = liveQuery(() => entriesBetween(from, to)).subscribe((rows) => {
      busy = new Set(rows.map((r) => dateOfWhere(r.where)));
    });
    return () => sub.unsubscribe();
  });

  function openDay(d) {
    app.viewDate = d;
    app.dayMode = 'day';
  }

  // ── Dropping an entry onto a date ──────────────────────────────────────
  let dropDay = $state(null);
  const DRAG_TYPE = 'application/x-bujo-entry';

  function ondragover(e, d) {
    if (!e.dataTransfer?.types.includes(DRAG_TYPE)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    dropDay = d;
  }

  async function ondrop(e, d) {
    e.preventDefault();
    dropDay = null;
    const entry = await db.entries.get(e.dataTransfer.getData(DRAG_TYPE));
    if (!entry) return;
    const siblings = await db.entries.where('where').equals(dayWhere(d)).sortBy('order');
    await act.drop(entry, dayWhere(d), null, siblings, app.today);
  }
</script>

<div class="cal">
  <div class="top">
    <button class="flip" onclick={() => (shown = addMonths(shown, -1))} title="Previous month">‹</button>
    <span class="month hl">{shown && monthLabel(shown)}</span>
    <button class="flip" onclick={() => (shown = addMonths(shown, 1))} title="Next month">›</button>
  </div>

  <table>
    <thead>
      <tr>
        <th class="wk" aria-label="Week"></th>
        {#each ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as letter}<th>{letter}</th>{/each}
      </tr>
    </thead>
    <tbody>
      {#each weeks as week (week[0])}
        <tr class:current={week[0] === viewMonday}>
          <td class="wk">
            <button onclick={() => (app.viewDate = week[0])} title="Show week {weekNumber(week[0])}">{weekNumber(week[0])}</button>
          </td>
          {#each week as d (d)}
            <td>
              <button
                class="day"
                class:other={d.slice(0, 7) !== shown}
                class:today={d === app.today}
                class:drop={dropDay === d}
                onclick={() => openDay(d)}
                ondragover={(e) => ondragover(e, d)}
                ondragleave={() => dropDay === d && (dropDay = null)}
                ondrop={(e) => ondrop(e, d)}
                title="Open {d}"
              >
                {Number(d.slice(8))}
                <span class="dot" class:on={busy.has(d)}></span>
              </button>
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .cal { display: flex; flex-direction: column; gap: 4px; }
  .top { display: flex; align-items: center; justify-content: space-between; }
  .month { font-family: var(--font-head); font-size: 1.25rem; font-weight: 600; }
  .flip {
    background: none;
    border: none;
    font-family: var(--font-mono);
    color: var(--ink-muted);
    cursor: pointer;
    padding: 0 6px;
    border-radius: 4px;
  }
  .flip:hover { color: var(--accent); background: var(--select); }

  table { width: 100%; border-collapse: separate; border-spacing: 0 1px; table-layout: fixed; }
  th { font-family: var(--font-mono); font-size: 0.62rem; font-weight: 400; color: var(--ink-muted); padding-bottom: 2px; }
  th.wk, td.wk { width: 22px; }
  td { padding: 0; text-align: center; }
  tr.current td { background: var(--select); }
  tr.current td:first-child { border-radius: 5px 0 0 5px; }
  tr.current td:last-child { border-radius: 0 5px 5px 0; }

  td.wk button {
    background: none;
    border: none;
    font-family: var(--font-mono);
    font-size: 0.6rem;
    color: var(--ink-muted);
    cursor: pointer;
    padding: 4px 0;
    width: 100%;
  }
  td.wk button:hover { color: var(--accent); }

  .day {
    position: relative;
    width: 100%;
    background: none;
    border: none;
    border-radius: 5px;
    font-family: var(--font-mono);
    font-size: 0.72rem;
    line-height: 1;
    padding: 5px 0 8px;
    color: var(--ink);
    cursor: pointer;
    font-variant-numeric: tabular-nums;
  }
  .day:hover { color: var(--accent); }
  .day.other { color: var(--ink-muted); opacity: 0.55; }
  .day.today { color: var(--accent); font-weight: 500; background: var(--highlighter); }
  .day.drop { box-shadow: inset 0 0 0 1.5px var(--accent); }

  .dot {
    position: absolute;
    left: 50%;
    bottom: 2px;
    width: 3px;
    height: 3px;
    margin-left: -1.5px;
    border-radius: 50%;
  }
  .dot.on { background: var(--accent); }
</style>
