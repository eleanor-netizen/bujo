<!--
  The Year view.

  Left: all 12 months at a glance, each listing the dates on its calendar
  page. Click a month to open it in the Month view.
  Right: the future log, for adding things to months that haven't started.

  [ and ] change year, t jumps back to this year.
-->
<script>
  import { liveQuery } from 'dexie';
  import { monthWhere } from '../lib/db.js';
  import { monthLabel } from '../lib/dates.js';
  import { glyphFor } from '../lib/parse.js';
  import { app, isTyping, overlayOpen, openMonth } from '../lib/app.svelte.js';
  import { entriesBetween, calendarBetween } from '../lib/queries.js';
  import { isMultiDay, startOf } from '../lib/spans.js';
  import { EntrySelection } from '../lib/selection.svelte.js';
  import PageHeader from './PageHeader.svelte';
  import FutureLog from './FutureLog.svelte';

  const year = $derived(app.viewYear);
  const thisYear = $derived(Number(app.today.slice(0, 4)));
  const thisMonth = $derived(app.today.slice(0, 7));
  const months = $derived(Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`));

  let dated = $state([]);
  let monthTasks = $state([]);

  $effect(() => {
    const y = year;
    const a = liveQuery(() => calendarBetween(`${y}-01-01`, `${y}-12-31`)).subscribe((v) => (dated = v));
    const b = liveQuery(() => entriesBetween(monthWhere(`${y}-01`), monthWhere(`${y}-12`))).subscribe((v) => (monthTasks = v));
    return () => { a.unsubscribe(); b.unsubscribe(); };
  });

  const SHOW = 7; // dates listed per month before "+ N more"
  const byMonth = $derived(Object.fromEntries(months.map((m) => {
    // Calendar lines that start this month, or run into it from an earlier month.
    const items = dated.filter((e) => startOf(e).slice(0, 7) === m || (isMultiDay(e) && startOf(e).slice(0, 7) < m && e.endDate.slice(0, 7) >= m));
    const open = monthTasks.filter((e) => e.where === monthWhere(m) && e.type === 'task' && e.state === 'open').length;
    return [m, { items, open }];
  })));

  // Selection covers the future log's entries (the grid is just for looking).
  let future = $state();
  const sel = new EntrySelection(() => future?.rows() ?? []);

  function onkeydown(e) {
    if (app.tab !== 'year' || overlayOpen()) return;
    if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case '[': app.viewYear = year - 1; return;
      case ']': app.viewYear = year + 1; return;
      case 't': app.viewYear = thisYear; return;
    }
    sel.handleKey(e);
  }

  // "3", or "3–7" for a multi-day entry (or "↳ 2" if it started last month and ends on the 2nd).
  const dayNum = (e, m) => {
    const s = startOf(e);
    if (!isMultiDay(e)) return String(Number(s.slice(8)));
    if (s.slice(0, 7) < m) return `↳${Number(e.endDate.slice(8))}`;
    return `${Number(s.slice(8))}–${Number(e.endDate.slice(8))}`;
  };
</script>

<svelte:window {onkeydown} />

<section class="year">
  <PageHeader unit="year" onprev={() => (app.viewYear = year - 1)} ontoday={() => (app.viewYear = thisYear)} onnext={() => (app.viewYear = year + 1)} isCurrent={year === thisYear} showToggle={false} todayLabel="this year">
    <span class="hl">{year}</span>
  </PageHeader>

  <div class="layout">
    <div class="grid">
      {#each months as m (m)}
        {@const info = byMonth[m]}
        <button class="cell" class:now={m === thisMonth} class:past={m < thisMonth} onclick={() => openMonth(m)} title="Open {monthLabel(m)}">
          <span class="name">{monthLabel(m).split(' ')[0]}</span>
          {#if info.items.length}
            <ul>
              {#each info.items.slice(0, SHOW) as e (e.id)}
                <li class="{e.type} {e.state ?? ''}">
                  <span class="d">{dayNum(e, m)}</span>
                  <span class="g">{glyphFor(e)}</span>
                  <span class="t">{e.priority ? '* ' : ''}{e.text}</span>
                </li>
              {/each}
            </ul>
            {#if info.items.length > SHOW}<span class="more">+ {info.items.length - SHOW} more</span>{/if}
          {/if}
          {#if info.open}<span class="tasks">{info.open} open task{info.open === 1 ? '' : 's'}</span>{/if}
        </button>
      {/each}
    </div>

    <aside class="side">
      <FutureLog bind:this={future} selection={sel} />
    </aside>
  </div>
</section>

<style>
  .year { display: grid; gap: var(--line); }
  .layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, 360px); gap: 40px; align-items: start; }

  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
  .cell {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    min-height: calc(var(--line) * 6);
    padding: 8px 10px;
    text-align: left;
    background: var(--paper-glass);
    border: 1px solid var(--rule);
    border-radius: 8px;
    cursor: pointer;
    font: inherit;
    color: inherit;
  }
  .cell:hover { border-color: var(--ink-muted); }
  .cell.now { border-color: var(--accent); }
  .name { font-family: var(--font-head); font-size: 1.35rem; font-weight: 600; line-height: 1.2; }
  .now .name { color: var(--accent); }
  .past .name { color: var(--ink-muted); }

  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 1px; }
  li { display: grid; grid-template-columns: 34px 14px minmax(0, 1fr); align-items: baseline; font-size: 0.82rem; line-height: 1.35; }
  .d { font-family: var(--font-mono); font-size: 0.68rem; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
  .g { font-family: var(--font-mono); font-size: 0.72rem; }
  .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .note .t { color: var(--ink-soft); }
  .done .t, .cancelled .t { color: var(--ink-muted); }
  .cancelled .t { text-decoration: line-through; }
  .more, .tasks { font-family: var(--font-mono); font-size: 0.66rem; color: var(--ink-muted); }
  .tasks { margin-top: auto; }

  .side { position: sticky; top: 72px; max-height: calc(100vh - 96px); overflow-y: auto; padding-right: 4px; }
</style>
