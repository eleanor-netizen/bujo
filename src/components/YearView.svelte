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
  import { monthLabel, monthGrid, addDays, daysBetween } from '../lib/dates.js';
  import { glyphFor } from '../lib/parse.js';
  import { app, isTyping, overlayOpen, openMonth } from '../lib/app.svelte.js';
  import { entriesBetween, calendarBetween } from '../lib/queries.js';
  import { isMultiDay, repeats, isSpecial, occurrenceStart, firstCovered } from '../lib/spans.js';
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
    // The calendar lines you ticked "year" for in the Month view, once each per
    // month (even if they repeat weekly), in date order, with the first date
    // each appears. (Everything else still shows in the future log.)
    const monthDates = monthGrid(m).flat().filter((d) => d.startsWith(m));
    const items = dated
      .filter((e) => e.inYear)
      .map((e) => ({ e, d: firstCovered(e, monthDates) }))
      .filter((x) => x.d)
      .sort((a, b) => a.d.localeCompare(b.d) || a.e.order - b.e.order);
    const open = monthTasks.filter((e) => e.where === monthWhere(m) && e.type === 'task' && e.state === 'open').length;
    return [m, { items, open }];
  })));

  const anyTicked = $derived(dated.some((e) => e.inYear));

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

  // "3", "3–7" for a multi-day entry, "↳2" if it ran in from last month
  // (ending on the 2nd), or "wkly" for something that repeats every week.
  const dayNum = (e, d, m) => {
    if (e.repeat === 'weekly' && repeats(e)) return 'wkly';
    const s = occurrenceStart(e, d);
    if (!isMultiDay(e)) return String(Number(s.slice(8)));
    const end = addDays(s, daysBetween(e.where.slice(4), e.endDate));
    if (s.slice(0, 7) < m) return `↳${Number(end.slice(8))}`;
    return `${Number(s.slice(8))}–${Number(end.slice(8))}`;
  };
</script>

<!-- Clicking empty space deselects (see EntrySelection.clickAway). -->
<svelte:window {onkeydown} onclick={(e) => sel.clickAway(e)} />

<section class="year">
  <PageHeader unit="year" onprev={() => (app.viewYear = year - 1)} ontoday={() => (app.viewYear = thisYear)} onnext={() => (app.viewYear = year + 1)} isCurrent={year === thisYear} showToggle={false} todayLabel="this year">
    <span class="hl">{year}</span>
  </PageHeader>

  <div class="layout">
    <div class="grid-wrap">
    {#if !anyTicked}
      <p class="hint">The grid shows only the dates you pick. In the Month view, hover a calendar line and click <span class="pill">year</span> (or select it and press <kbd>y</kbd>).</p>
    {/if}
    <div class="grid">
      {#each months as m (m)}
        {@const info = byMonth[m]}
        <button class="cell" class:now={m === thisMonth} class:past={m < thisMonth} onclick={() => openMonth(m)} title="Open {monthLabel(m)}">
          <span class="name">{monthLabel(m).split(' ')[0]}</span>
          {#if info.items.length}
            <ul>
              {#each info.items.slice(0, SHOW) as { e, d } (e.id)}
                <li class="{e.type} {e.state ?? ''}" class:special={isSpecial(e)}>
                  <span class="d">{dayNum(e, d, m)}</span>
                  <span class="g">{glyphFor(e)}</span>
                  <span class="t"><span class:marker={e.priority}>{e.text}</span>{#if repeats(e)}<span class="rep">&nbsp;↻</span>{/if}</span>
                </li>
              {/each}
            </ul>
            {#if info.items.length > SHOW}<span class="more">+ {info.items.length - SHOW} more</span>{/if}
          {/if}
          {#if info.open}<span class="tasks">{info.open} open task{info.open === 1 ? '' : 's'}</span>{/if}
        </button>
      {/each}
    </div>
    </div>

    <aside class="side">
      <FutureLog bind:this={future} selection={sel} />
    </aside>
  </div>
</section>

<style>
  .year { display: grid; gap: var(--line); }
  .layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, 360px); gap: 40px; align-items: start; }

  .grid-wrap { display: grid; gap: 12px; min-width: 0; }
  .hint { margin: 0; color: var(--ink-muted); font-size: 0.9rem; max-width: 62ch; }
  .pill { font-family: var(--font-mono); font-size: 0.68rem; border: 1px solid var(--rule); border-radius: 4px; padding: 0 5px; color: var(--ink); }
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
  .special .t, .special .g { color: var(--ink-special); }
  .rep { color: var(--ink-muted); font-size: 0.72rem; }
  .more, .tasks { font-family: var(--font-mono); font-size: 0.66rem; color: var(--ink-muted); }
  .tasks { margin-top: auto; }

  .side { position: sticky; top: 72px; max-height: calc(100vh - 96px); overflow-y: auto; padding-right: 4px; }
</style>
