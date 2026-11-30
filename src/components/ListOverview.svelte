<!--
  The overview at the start of the Lists and Trackers tabs: one card per
  list or tracker, so you can see how things stand at a glance.

    lists:     the latest few lines, and how many tasks are still open
    trackers:  a month's squares for each row, with its total
               (‹ › change month, like inside a tracker)

  Click a card to open it.
-->
<script>
  import { liveQuery } from 'dexie';
  import { db } from '../lib/db.js';
  import { app } from '../lib/app.svelte.js';
  import { glyphFor } from '../lib/parse.js';
  import { monthGrid, monthLabel, addMonths } from '../lib/dates.js';
  import { TEMPLATES } from '../lib/lists.js';

  let { kind, lists, counts, onopen, oncreate } = $props();
  const isTrackers = $derived(kind === 'trackers');

  const PREVIEW = 4; // lines shown per list card

  // Every line in every list, grouped by list.
  let lines = $state({});
  $effect(() => {
    if (isTrackers) return;
    const sub = liveQuery(async () => {
      const rows = await db.entries.where('where').startsWith('list:').toArray();
      const by = {};
      for (const r of rows) (by[r.where.slice(5)] ||= []).push(r);
      for (const k in by) by[k].sort((a, b) => a.order - b.order);
      return by;
    }).subscribe((v) => (lines = v));
    return () => sub.unsubscribe();
  });

  // The month shown on the tracker cards: shared with each tracker's own page,
  // so opening a card keeps you in the same month.
  const ym = $derived(app.trackerMonth);
  const thisMonth = $derived(app.today.slice(0, 7));

  // That month's filled squares for every tracker, as a set of "listId|rowId|date".
  const days = $derived(monthGrid(ym).flat().filter((d) => d.startsWith(ym)));
  let filled = $state(new Set());
  $effect(() => {
    if (!isTrackers) return;
    const month = ym;
    const ids = lists.map((l) => l.id);
    const sub = liveQuery(async () => {
      const set = new Set();
      for (const id of ids) {
        for (const m of await db.marks.where('[listId+month]').equals([id, month]).toArray()) set.add(m.id);
      }
      return set;
    }).subscribe((v) => (filled = v));
    return () => sub.unsubscribe();
  });

  const isTask = (e) => e.type === 'task';
  const openCount = (id) => (lines[id] || []).filter((e) => isTask(e) && e.state === 'open').length;
  const doneCount = (id) => (lines[id] || []).filter((e) => isTask(e) && e.state === 'done').length;
  const taskCount = (id) => (lines[id] || []).filter(isTask).length;

  // A brain dump shows its newest lines; a checklist its first unfinished items.
  function preview(l) {
    const all = lines[l.id] || [];
    if (l.template === 'plain') {
      const todo = all.filter((e) => !(isTask(e) && (e.state === 'done' || e.state === 'cancelled')));
      return todo.slice(0, PREVIEW);
    }
    return all.slice(-PREVIEW);
  }

  function summary(l) {
    if (l.template === 'plain') {
      const total = taskCount(l.id);
      return total ? `${doneCount(l.id)} of ${total} done` : 'empty';
    }
    const n = (lines[l.id] || []).filter((e) => e.type !== 'heading').length;
    const open = openCount(l.id);
    if (!n) return 'empty';
    return `${n} line${n === 1 ? '' : 's'}${open ? ` · ${open} open task${open === 1 ? '' : 's'}` : ''}`;
  }

  const rowTotal = (l, r) => days.filter((d) => filled.has(`${l.id}|${r.id}|${d}`)).length;
</script>

<section class="overview">
  <header class="head">
    <h1 class="hl">{isTrackers ? 'Trackers' : 'Lists'}</h1>
    {#if isTrackers && lists.length}
      <span class="spacer"></span>
      <nav class="nav" aria-label="Choose month">
        <button class="btn" onclick={() => (app.trackerMonth = addMonths(ym, -1))} title="Previous month">‹</button>
        <span class="sub">{monthLabel(ym)}</span>
        <button class="btn" onclick={() => (app.trackerMonth = addMonths(ym, 1))} title="Next month">›</button>
        {#if ym !== thisMonth}<button class="btn primary" onclick={() => (app.trackerMonth = thisMonth)}>this month</button>{/if}
      </nav>
    {/if}
  </header>

  {#if !lists.length}
    <div class="empty">
      <p>
        {isTrackers
          ? 'No trackers yet. A tracker is a grid of things × days of the month: habits, or anything you want to count.'
          : 'No lists yet. A brain dump is a freeform page with no dates; a checklist is for ticking things off.'}
      </p>
      <button class="btn primary" onclick={oncreate}>+ New {isTrackers ? 'tracker' : 'list'}</button>
    </div>
  {:else}
    <div class="cards">
      {#each lists as l (l.id)}
        <button class="card" onclick={() => onopen(l.id)} title="Open {l.name}">
          <span class="top">
            <span class="glyph">{TEMPLATES[l.template].glyph}</span>
            <span class="name">{l.name}</span>
          </span>

          {#if isTrackers}
            {#if l.rows?.length}
              <span class="grid">
                {#each l.rows as r (r.id)}
                  <span class="trow">
                    <span class="rname">{r.name}</span>
                    <span class="strip">
                      {#each days as d (d)}<span class="sq" class:on={filled.has(`${l.id}|${r.id}|${d}`)} class:today={d === app.today}></span>{/each}
                    </span>
                    <span class="tot">{rowTotal(l, r)}</span>
                  </span>
                {/each}
              </span>
            {:else}
              <span class="none">No rows yet.</span>
            {/if}
          {:else}
            {@const p = preview(l)}
            {#if p.length}
              <ul>
                {#each p as e (e.id)}
                  <li class="{e.type} {e.state ?? ''}" class:heading={e.type === 'heading'}>
                    <span class="g">{l.template === 'plain' && isTask(e) ? (e.state === 'done' ? '☑' : '☐') : glyphFor(e)}</span>
                    <span class="t"><span class:marker={e.priority}>{e.text}</span></span>
                  </li>
                {/each}
              </ul>
            {:else}
              <span class="none">Nothing here yet.</span>
            {/if}
            <span class="meta">{summary(l)}</span>
          {/if}
        </button>
      {/each}
    </div>
  {/if}
</section>

<style>
  .overview { display: grid; gap: var(--line); }
  .head { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
  .spacer { flex: 1; }
  .nav { display: flex; gap: 6px; align-items: center; }
  .nav .sub { min-width: 110px; text-align: center; }
  h1 { font-family: var(--font-head); font-size: 2.4rem; font-weight: 600; margin: 0; line-height: 1.1; }
  .sub { font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); }

  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; align-items: start; }
  .card {
    display: flex;
    flex-direction: column;
    gap: 8px;
    text-align: left;
    padding: 12px 14px;
    border: 1px solid var(--rule);
    border-radius: 10px;
    background: var(--paper-glass);
    cursor: pointer;
    font: inherit;
    color: inherit;
    min-width: 0;
  }
  .card:hover { border-color: var(--accent); }
  .top { display: flex; gap: 8px; align-items: baseline; }
  .glyph { font-family: var(--font-mono); color: var(--accent); }
  .name { font-family: var(--font-head); font-size: 1.45rem; font-weight: 600; line-height: 1.2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  li { display: grid; grid-template-columns: 18px minmax(0, 1fr); font-size: 0.9rem; line-height: 1.4; }
  .g { font-family: var(--font-mono); font-size: 0.8rem; }
  .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .note .t { color: var(--ink-soft); }
  li.heading { grid-template-columns: 0 minmax(0, 1fr); }
  li.heading .g { visibility: hidden; }
  li.heading .t { font-family: var(--font-head); font-weight: 600; font-size: 1.05rem; }
  .done .t, .migrated .t, .scheduled .t { color: var(--ink-muted); }
  .cancelled .t { text-decoration: line-through; color: var(--ink-muted); }
  .meta, .none { font-family: var(--font-mono); font-size: 0.68rem; color: var(--ink-muted); }

  /* Tracker cards: a tiny strip of this month's squares per row. */
  .grid { display: grid; gap: 4px; }
  .trow { display: grid; grid-template-columns: minmax(0, 72px) minmax(0, 1fr) 22px; gap: 8px; align-items: center; }
  .rname { font-size: 0.85rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .strip { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 1px; }
  .strip .sq { height: 9px; border-radius: 1.5px; background: var(--rule); }
  .strip .sq.on { background: var(--accent); }
  .strip .sq.today:not(.on) { box-shadow: inset 0 0 0 1px var(--accent); }
  .tot { font-family: var(--font-mono); font-size: 0.68rem; color: var(--ink-muted); text-align: right; font-variant-numeric: tabular-nums; }

  .empty { display: grid; gap: 10px; justify-items: start; }
  .empty p { margin: 0; color: var(--ink-soft); max-width: 56ch; }
</style>
