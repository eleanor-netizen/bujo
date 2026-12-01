<!--
  The Month view, like the monthly log in a paper bullet journal.

  Left: the calendar page, one line per date. Lines start as events (○),
  and the usual prefixes work (- note, . task, * priority, ! idea).
  Whatever you write here also shows up in that day's log, under
  "From the calendar". (Entries added on a day page stay on that day.)

  Right: the month's task list, for things to do this month that don't
  belong to a particular day yet. Drag tasks onto a date, a day in the
  Week view, or back again.

  [ and ] change month, t jumps back to this month.
-->
<script>
  import { liveQuery } from 'dexie';
  import { db, calWhere, monthWhere, getSetting } from '../lib/db.js';
  import { addMonths, monthLabel, monthGrid, longParts } from '../lib/dates.js';
  import { app, isTyping, overlayOpen, openDay } from '../lib/app.svelte.js';
  import { calendarBetween, tasksToMigrate } from '../lib/queries.js';
  import { covers, startsOn, spanLabel, repeatLabel, isSpecial } from '../lib/spans.js';
  import { EntrySelection } from '../lib/selection.svelte.js';
  import { dropZone } from '../lib/dropzone.js';
  import DropList from './DropList.svelte';
  import NewEntry from './NewEntry.svelte';
  import PageHeader from './PageHeader.svelte';

  const ym = $derived(app.viewMonth);
  const isThisMonth = $derived(ym === app.today.slice(0, 7));

  // Every date in the month, in order.
  const dates = $derived(monthGrid(ym).flat().filter((d) => d.startsWith(ym)));

  let calEntries = $state([]);
  let tasks = $state([]);
  let taskLine = $state();

  $effect(() => {
    const [first, last] = [dates[0], dates.at(-1)];
    const sub = liveQuery(() => calendarBetween(first, last)).subscribe((v) => (calEntries = v));
    return () => sub.unsubscribe();
  });

  $effect(() => {
    const where = monthWhere(ym);
    const sub = liveQuery(() => db.entries.where('where').equals(where).sortBy('order')).subscribe((v) => (tasks = v));
    return () => sub.unsubscribe();
  });

  // For each date: the entries that start on it, and multi-day ones still running from an earlier date.
  // (Repeating entries count as "starting" on each date they come round again.)
  const byDate = $derived(Object.fromEntries(dates.map((d) => [d, calEntries.filter((e) => startsOn(e, d))])));
  const runningOn = $derived(Object.fromEntries(dates.map((d) => [d, calEntries.filter((e) => !startsOn(e, d) && covers(e, d))])));
  const calNote = (e, d) => [spanLabel(e, d), repeatLabel(e)].filter(Boolean).join(' · ') || null;

  // Which date line has its "add" box open (dates that already have entries
  // show the box only after you click +, to keep the page one line per date).
  let addingTo = $state(null);

  // ── Selection and keyboard ─────────────────────────────────────────────
  const sel = new EntrySelection(() => [...calEntries, ...tasks]);

  $effect(() => {
    ym;
    sel.clear();
    addingTo = null;
  });

  $effect(() => {
    if (app.focusId && [...calEntries, ...tasks].some((e) => e.id === app.focusId)) {
      sel.selectedId = app.focusId;
      app.focusId = null;
    }
  });

  // A gentle note at the start of a month: never starts a session by itself.
  let waiting = $state(0);
  let migratedThisMonth = $state(true);
  $effect(() => {
    const today = app.today;
    const sub = liveQuery(async () => ({
      n: (await tasksToMigrate(today)).length,
      done: (await getSetting('lastMigrationMonth')) === today.slice(0, 7),
    })).subscribe((v) => { waiting = v.n; migratedThisMonth = v.done; });
    return () => sub.unsubscribe();
  });

  // Close a date's extra "add" line once the cursor has really left that date.
  // (Checked a moment later: clicking + removes the + button, which briefly
  // looks like focus leaving, before the new line takes the cursor.)
  function closeAddIfLeft(lineEl, d) {
    setTimeout(() => {
      if (addingTo === d && !lineEl.contains(document.activeElement)) addingTo = null;
    }, 0);
  }

  const go = (n) => (app.viewMonth = addMonths(ym, n));
  const goThisMonth = () => (app.viewMonth = app.today.slice(0, 7));

  function onkeydown(e) {
    if (app.tab !== 'month' || overlayOpen()) return;
    if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case '[': go(-1); return;
      case ']': go(1); return;
      case 't': goThisMonth(); return;
      case 'n': case 'a': e.preventDefault(); sel.selectedId = null; taskLine?.focus(); return;
    }
    sel.handleKey(e);
  }

  const dayInfo = (d) => {
    const p = longParts(d);
    const dow = new Date(p.year, Number(d.slice(5, 7)) - 1, p.day).getDay();
    return { num: p.day, letter: p.weekday.slice(0, 2).toLowerCase(), weekend: dow === 0 || dow === 6, monday: dow === 1 };
  };

  const [monthName, yearNum] = $derived(monthLabel(ym).split(' '));
</script>

<!-- Clicking empty space deselects (see EntrySelection.clickAway). -->
<svelte:window {onkeydown} onclick={(e) => sel.clickAway(e)} />

<section class="month">
  <PageHeader unit="month" onprev={() => go(-1)} ontoday={goThisMonth} onnext={() => go(1)} isCurrent={isThisMonth} showToggle={false} todayLabel="this month">
    <span class="hl">{monthName}</span> <span class="year">{yearNum}</span>
    {#snippet extra()}
      <button class="btn" onclick={() => (app.migrationOpen = true)} title="Go through every open task from before today, one at a time">migrate month…</button>
    {/snippet}
  </PageHeader>

  <!-- Only during the first week of the month, and only until you've done a session this month. -->
  {#if isThisMonth && waiting && !migratedThisMonth && Number(app.today.slice(8)) <= 7}
    <p class="nudge">
      A new month. {waiting} open task{waiting === 1 ? '' : 's'} from before today {waiting === 1 ? 'is' : 'are'} waiting for a decision whenever you're ready.
      <button class="btn primary" onclick={() => (app.migrationOpen = true)}>start migration</button>
    </p>
  {/if}

  <div class="spread">
    <!-- The calendar page -->
    <div class="calendar" aria-label="Calendar">
      {#each dates as d (d)}
        {@const info = dayInfo(d)}
        {@const items = byDate[d]}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class="line"
          class:weekend={info.weekend}
          class:monday={info.monday}
          class:today={d === app.today}
          use:dropZone={() => ({ where: calWhere(d), siblings: byDate[d] })}
          onfocusout={(e) => closeAddIfLeft(e.currentTarget, d)}
        >
          <button class="num" onclick={() => openDay(d)} title="Open this day">
            <span class:hl={d === app.today}>{info.num}</span>
          </button>
          <span class="dow">{info.letter}</span>
          <div class="items">
            {#each runningOn[d] as e (e.id)}
              <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
              <div class="running" class:special={isSpecial(e)} class:priority={e.priority} onclick={() => (sel.selectedId = e.id)} title="{e.text}, {spanLabel(e, d)}">↳ {e.text}</div>
            {/each}
            {#if items.length}
              <DropList entries={items} where={calWhere(d)} selection={sel} compact={true} noteFor={(e) => calNote(e, d)} onDate={d} highlightPriority={true} yearToggle={true} />
            {/if}
            {#if (!items.length && !runningOn[d].length) || addingTo === d}
              <NewEntry where={calWhere(d)} defaultType="event" compact={true} quiet={!items.length} placeholder="" autofocus={addingTo === d} onleave={() => (addingTo = null)} />
            {/if}
          </div>
          {#if (items.length || runningOn[d].length) && addingTo !== d}
            <button class="plus" onclick={() => (addingTo = d)} title="Add another line for this date">+</button>
          {/if}
        </div>
      {/each}
    </div>

    <!-- The month's task list -->
    <div class="tasks">
      <h2 class="label hl">Tasks for {monthName}</h2>
      <DropList entries={tasks} where={monthWhere(ym)} selection={sel} highlightPriority={true} />
      <NewEntry bind:this={taskLine} where={monthWhere(ym)} placeholder="Add a task for this month…" />
      {#if !tasks.length}
        <p class="hint">Things to do this month that don't belong to a particular day. Drag them onto a date when you're ready.</p>
      {/if}
    </div>
  </div>
</section>

<style>
  .month { display: grid; gap: var(--line); }
  .year { font-family: var(--font-mono); font-size: 0.8rem; color: var(--ink-muted); margin-left: 6px; font-weight: 400; }

  .nudge { margin: 0; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; background: var(--surface); border: 1px solid var(--rule); border-radius: 8px; padding: 8px 12px; font-size: 0.92rem; color: var(--ink-soft); }
  .spread { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 48px; align-items: start; }

  /* One line per date, like the left page of a monthly log. */
  .calendar { display: grid; }
  .line {
    display: grid;
    grid-template-columns: 30px 24px minmax(0, 1fr) 22px;
    align-items: start;
    min-height: var(--line);
    border-bottom: 1px solid transparent;
  }
  .line.monday { border-top: 1px solid var(--rule); } /* a faint rule between weeks */
  .line.weekend .num, .line.weekend .dow { color: var(--ink-muted); }
  .line:global(.drop-over) { box-shadow: inset 0 -2px 0 var(--accent); }

  .num {
    background: none;
    border: none;
    padding: 2px 4px 0 0;
    text-align: right;
    font-family: var(--font-mono);
    font-size: 0.78rem;
    color: var(--ink);
    cursor: pointer;
    font-variant-numeric: tabular-nums;
  }
  .num:hover { color: var(--accent); }
  .today .num { color: var(--accent); font-weight: 500; }
  /* Today's line stands out: a soft band with an accent edge, like today's box in the Week view. */
  .line.today { background: var(--select); border-radius: 6px; box-shadow: inset 2px 0 0 var(--accent); }
  .line.today .dow { color: var(--accent); }
  .dow { font-family: var(--font-mono); font-size: 0.68rem; color: var(--ink-muted); padding-top: 4px; }
  .items { min-width: 0; }
  .running.priority { color: var(--ink); }
  .running.special { color: var(--ink-special); opacity: 0.75; }
  .running {
    font-size: 0.82rem;
    line-height: var(--line);
    padding-left: 20px;
    color: var(--ink-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    cursor: default;
  }

  .plus {
    background: none;
    border: none;
    font-family: var(--font-mono);
    color: var(--ink-muted);
    cursor: pointer;
    visibility: hidden;
    border-radius: 4px;
  }
  .line:hover .plus { visibility: visible; }
  .plus:hover { color: var(--accent); background: var(--select); }

  .tasks { display: grid; gap: 4px; position: sticky; top: 72px; }
  .label { font-family: var(--font-head); font-weight: 600; font-size: 1.5rem; line-height: 1.3; margin: 0 0 4px; justify-self: start; }
  .hint { margin: 6px 0 0; color: var(--ink-muted); font-size: 0.88rem; line-height: 1.4; max-width: 44ch; }
</style>
