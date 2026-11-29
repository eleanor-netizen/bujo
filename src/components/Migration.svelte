<!--
  Monthly migration: a focused session that walks through every open task
  from before today, one at a time, so you decide what each one deserves.

    m  migrate to this month's task list (">")
    t  migrate to today (">")
    s  schedule for a later date or month ("<")
    d  drop: it's cancelled (struck through) and stays visible where it was
    k  keep it open for now (it'll come up again next time)
    ←  go back to the previous task (undoing what you chose for it)
    Esc  pause: anything you haven't reached waits for next time

  It only ever starts when you press the button. Nothing is migrated
  automatically. Migrated and scheduled originals stay marked > or < on
  their old page, with a copy in the new place, as on paper.
-->
<script>
  import { onMount } from 'svelte';
  import { db, dayWhere, monthWhere, dateOfWhere, isDayWhere, setSetting } from '../lib/db.js';
  import { app } from '../lib/app.svelte.js';
  import { tasksToMigrate } from '../lib/queries.js';
  import { addDays, addMonths, monthLabel, shortLabel, daysBetween } from '../lib/dates.js';
  import { undo } from '../lib/undo.svelte.js';
  import * as act from '../lib/actions.js';

  const today = app.today;
  const thisMonth = today.slice(0, 7);
  const thisMonthName = monthLabel(thisMonth).split(' ')[0];

  let ids = $state(null); // the tasks to go through, fixed when the session starts
  let index = $state(0);
  let current = $state(null); // the current task, read fresh from the database
  let steps = []; // what was chosen at each step, so ← can undo it
  let scheduling = $state(false);
  let scheduleDate = $state(addDays(today, 1));
  let dateBox = $state();
  let counts = $state({ month: 0, today: 0, scheduled: 0, dropped: 0, kept: 0 });

  const finished = $derived(ids !== null && index >= ids.length);

  onMount(async () => {
    ids = (await tasksToMigrate(today)).map((e) => e.id);
    await load();
  });

  /** Read the task at `index`; skip any that were changed elsewhere and are no longer open. */
  async function load() {
    while (ids && index < ids.length) {
      const e = await db.entries.get(ids[index]);
      if (e && e.type === 'task' && e.state === 'open') {
        current = e;
        return;
      }
      steps.push({ kind: 'gone' });
      index++;
    }
    current = null;
    if (finished) await setSetting('lastMigrationMonth', thisMonth);
  }

  async function decide(kind) {
    if (!current || finished) return;
    const e = current;
    if (kind === 'month') await act.moveTaskTo(e, monthWhere(thisMonth), 'migrated', today);
    else if (kind === 'today') await act.moveTaskTo(e, dayWhere(today), 'migrated', today);
    else if (kind === 'dropped') await act.dropTask(e);
    counts[kind === 'kept' ? 'kept' : kind]++;
    steps.push({ kind });
    scheduling = false;
    index++;
    await load();
  }

  async function scheduleTo(where) {
    if (!current) return;
    await act.moveTaskTo(current, where, 'scheduled', today);
    counts.scheduled++;
    steps.push({ kind: 'scheduled' });
    scheduling = false;
    index++;
    await load();
  }

  async function back() {
    // Step back over tasks that were skipped automatically, then undo the last real choice.
    while (steps.length && steps.at(-1).kind === 'gone') { steps.pop(); index--; }
    const last = steps.pop();
    if (!last) return;
    if (last.kind !== 'kept') await undo();
    counts[last.kind]--;
    index--;
    scheduling = false;
    await load();
  }

  function close() {
    app.migrationOpen = false;
  }

  function startScheduling() {
    scheduling = true;
    scheduleDate = addDays(today, 1);
    queueMicrotask(() => dateBox?.focus());
  }

  function onkeydown(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (scheduling) {
      if (e.key === 'Escape') { e.preventDefault(); scheduling = false; }
      else if (e.key === 'Enter' && scheduleDate > today) { e.preventDefault(); scheduleTo(dayWhere(scheduleDate)); }
      return;
    }
    if (finished || ids?.length === 0) {
      if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); close(); }
      return;
    }
    const map = { m: 'month', t: 'today', d: 'dropped', k: 'kept', ' ': 'kept' };
    if (map[e.key]) { e.preventDefault(); decide(map[e.key]); }
    else if (e.key === 's') { e.preventDefault(); startScheduling(); }
    else if (e.key === 'ArrowLeft' || e.key === 'Backspace') { e.preventDefault(); back(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  }

  // Where the current task came from, in words.
  const origin = $derived.by(() => {
    if (!current) return '';
    const w = current.where;
    if (w.startsWith('month:')) return `from ${monthLabel(dateOfWhere(w))}'s task list`;
    const d = dateOfWhere(w);
    const ago = daysBetween(d, today);
    const when = ago === 1 ? 'yesterday' : `${ago} days ago`;
    return `from ${isDayWhere(w) ? '' : 'the calendar, '}${shortLabel(d)} · ${when}`;
  });

  const laterMonths = Array.from({ length: 6 }, (_, i) => addMonths(thisMonth, i + 1));
  const total = $derived(ids?.length ?? 0);
</script>

<svelte:window {onkeydown} />

<div class="session" role="dialog" aria-label="Monthly migration">
  <header class="top">
    <h1 class="hl">Migration</h1>
    {#if total && !finished}
      <span class="progress">
        <span class="count">{index + 1} of {total}</span>
        <span class="bar"><span style="width: {(index / total) * 100}%"></span></span>
      </span>
    {/if}
    <button class="btn" onclick={close} title="Pause (Esc). Anything left waits for next time">{finished || !total ? 'close' : 'pause'}</button>
  </header>

  <main class="stage">
    {#if ids === null}
      <p class="quiet">Gathering open tasks…</p>
    {:else if total === 0}
      <div class="done">
        <h2>All clear</h2>
        <p>There are no open tasks from before today. Nothing to migrate.</p>
        <button class="btn primary" onclick={close}>back to the journal</button>
      </div>
    {:else if finished}
      <div class="done">
        <h2>Done</h2>
        <ul class="summary">
          {#if counts.month}<li><b>{counts.month}</b> migrated to {thisMonthName}'s tasks</li>{/if}
          {#if counts.today}<li><b>{counts.today}</b> migrated to today</li>{/if}
          {#if counts.scheduled}<li><b>{counts.scheduled}</b> scheduled for later</li>{/if}
          {#if counts.dropped}<li><b>{counts.dropped}</b> dropped</li>{/if}
          {#if counts.kept}<li><b>{counts.kept}</b> kept open for next time</li>{/if}
        </ul>
        <button class="btn primary" onclick={close}>back to the journal</button>
      </div>
    {:else if current}
      <p class="intro">For each open task: carry it into this month, move it to today, schedule it for later, or let it go.</p>
      <div class="card">
        <p class="origin">{origin}</p>
        <p class="task">
          {#if current.priority}<span class="sig">*</span>{/if}{#if current.idea}<span class="sig">!</span>{/if}
          <span class="bullet">•</span>
          <span class:marker={current.priority}>{current.text}</span>
        </p>
      </div>

      {#if scheduling}
        <div class="schedule">
          <label>on a date <input type="date" bind:this={dateBox} bind:value={scheduleDate} min={addDays(today, 1)} /></label>
          <button class="btn primary" disabled={!(scheduleDate > today)} onclick={() => scheduleTo(dayWhere(scheduleDate))}>schedule</button>
          <span class="or">or a month</span>
          {#each laterMonths as m}
            <button class="btn" onclick={() => scheduleTo(monthWhere(m))}>{monthLabel(m).split(' ')[0].slice(0, 3).toLowerCase()}</button>
          {/each}
          <button class="btn" onclick={() => (scheduling = false)}>cancel</button>
        </div>
      {:else}
        <div class="choices">
          <button class="choice primary" onclick={() => decide('month')}><kbd>m</kbd> migrate to {thisMonthName}</button>
          <button class="choice" onclick={() => decide('today')}><kbd>t</kbd> migrate to today</button>
          <button class="choice" onclick={startScheduling}><kbd>s</kbd> schedule…</button>
          <button class="choice" onclick={() => decide('dropped')}><kbd>d</kbd> drop</button>
          <button class="choice" onclick={() => decide('kept')}><kbd>k</kbd> keep open</button>
        </div>
        <p class="foot">
          <button class="link" onclick={back} disabled={index === 0}><kbd>←</kbd> back</button>
          <span><kbd>Esc</kbd> pause</span>
        </p>
      {/if}
    {/if}
  </main>
</div>

<style>
  .session {
    position: fixed;
    inset: 0;
    z-index: 25;
    background-color: var(--paper);
    background-image: radial-gradient(circle, var(--dot) 1px, transparent 1.3px);
    background-size: var(--line) var(--line);
    background-position: calc(var(--line) / 2) calc(var(--line) / 2);
    display: grid;
    grid-template-rows: auto 1fr;
  }
  .top { display: flex; align-items: center; gap: 24px; padding: 18px 32px; }
  .top h1 { margin: 0 auto 0 0; font-family: var(--font-head); font-weight: 600; font-size: 2rem; }
  .progress { flex: 1; display: flex; align-items: center; gap: 12px; max-width: 420px; }
  .count { font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .bar { flex: 1; height: 3px; background: var(--rule); border-radius: 2px; overflow: hidden; }
  .bar span { display: block; height: 100%; background: var(--accent); transition: width 0.2s; }

  .stage { display: grid; align-content: center; justify-items: center; gap: 28px; padding: 0 32px 12vh; }
  .intro { margin: 0; color: var(--ink-muted); font-size: 0.95rem; text-align: center; max-width: 52ch; }
  .card {
    width: min(640px, 100%);
    background: var(--surface);
    border: 1px solid var(--rule);
    border-radius: 12px;
    padding: 22px 28px 26px;
    box-shadow: 0 10px 30px rgba(31, 42, 68, 0.08);
  }
  .origin { margin: 0 0 10px; font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); }
  .task { margin: 0; font-size: 1.7rem; line-height: 1.35; display: flex; gap: 10px; align-items: baseline; overflow-wrap: anywhere; }
  .sig { font-family: var(--font-mono); color: var(--accent); font-size: 1.1rem; }
  .bullet { font-family: var(--font-mono); font-size: 1.2rem; }

  .choices { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
  .choice {
    font-family: var(--font-mono);
    font-size: 0.85rem;
    padding: 9px 14px;
    border-radius: 8px;
    border: 1px solid var(--rule);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .choice:hover { border-color: var(--accent); color: var(--accent); }
  .choice.primary { border-color: var(--accent); color: var(--accent); }

  .schedule { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: center; font-family: var(--font-mono); font-size: 0.8rem; color: var(--ink-muted); }
  .schedule input { font-family: var(--font-mono); font-size: 0.8rem; padding: 3px 6px; border: 1px solid var(--accent); border-radius: 5px; background: var(--surface); color: var(--ink); margin-left: 6px; }
  .or { margin-left: 10px; }

  .foot { margin: 0; display: flex; gap: 18px; font-family: var(--font-mono); font-size: 0.72rem; color: var(--ink-muted); }
  .link { background: none; border: none; padding: 0; font: inherit; color: inherit; cursor: pointer; display: flex; gap: 6px; align-items: center; }
  .link:disabled { opacity: 0.4; cursor: default; }

  .done { text-align: center; display: grid; gap: 14px; justify-items: center; }
  .done h2 { margin: 0; font-family: var(--font-head); font-size: 2.6rem; font-weight: 600; }
  .done p, .quiet { margin: 0; color: var(--ink-soft); }
  .summary { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; font-size: 1.05rem; }
  .summary b { font-family: var(--font-mono); font-weight: 500; color: var(--accent); margin-right: 6px; }
</style>
