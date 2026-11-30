<!--
  Ideas: every line marked ! (inspiration), wherever you wrote it: day logs,
  calendar lines, month task lists, brain dumps and checklists. Newest first,
  grouped by month. This page builds itself; there's nothing to add here.

  Click the grey note on the right ("Tue 24 Nov →") to go to where it was
  written. Select a line and press ! to take it off the list (it stays where
  it was, just without the mark). Other keys work as anywhere else.
-->
<script>
  import { liveQuery } from 'dexie';
  import { db } from '../lib/db.js';
  import { app, isTyping, overlayOpen, openEntry } from '../lib/app.svelte.js';
  import { placeLabel } from '../lib/places.js';
  import { monthLabel } from '../lib/dates.js';
  import { EntrySelection } from '../lib/selection.svelte.js';
  import DropList from './DropList.svelte';

  let ideas = $state([]);
  let listNames = $state({});
  $effect(() => {
    const a = liveQuery(async () => {
      const all = await db.entries.filter((e) => !!e.idea).toArray();
      const ids = new Set(all.map((e) => e.id));
      // A migrated idea shows once: its latest copy stands for both.
      return all.filter((e) => !(e.movedTo && ids.has(e.movedTo.id)));
    }).subscribe((v) => (ideas = v));
    const b = liveQuery(() => db.lists.toArray()).subscribe((v) => (listNames = Object.fromEntries(v.map((l) => [`list:${l.id}`, l.name]))));
    return () => { a.unsubscribe(); b.unsubscribe(); };
  });

  // Group by the month each idea was written (newest month, and newest idea, first).
  const groups = $derived.by(() => {
    const by = {};
    for (const e of [...ideas].sort((x, y) => y.createdAt - x.createdAt)) {
      const d = new Date(e.createdAt);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      (by[ym] ||= []).push(e);
    }
    return Object.entries(by).sort((a, b) => b[0].localeCompare(a[0]));
  });

  const where = (e) => listNames[e.where] ?? placeLabel(e.where, app.today, e.endDate);

  const sel = new EntrySelection(() => groups.flatMap(([, list]) => list));

  function onkeydown(e) {
    if (app.tab !== 'lists' || overlayOpen()) return;
    if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    sel.handleKey(e);
  }
</script>

<svelte:window {onkeydown} onclick={(e) => sel.clickAway(e)} />

<section class="ideas">
  <header class="head">
    <h1 class="hl">Ideas</h1>
    <span class="kind">every line marked ! · {ideas.length}</span>
  </header>

  {#if !ideas.length}
    <p class="empty">
      Nothing here yet. Mark a line with <kbd>!</kbd> anywhere in your journal (type <kbd>! </kbd> at the start,
      or select it and press <kbd>!</kbd>) and it will gather here.
    </p>
  {:else}
    {#each groups as [ym, list] (ym)}
      <div class="group">
        <h2>{monthLabel(ym)}</h2>
        <DropList entries={list} selection={sel} noteFor={where} onnoteclick={openEntry} />
      </div>
    {/each}
  {/if}
</section>

<style>
  .ideas { display: grid; gap: var(--line); max-width: 760px; }
  .head { display: flex; align-items: baseline; gap: 12px; }
  h1 { margin: 0; font-family: var(--font-head); font-weight: 600; font-size: 2.4rem; line-height: 1.1; }
  .kind { font-family: var(--font-mono); font-size: 0.72rem; color: var(--ink-muted); }
  .group { display: grid; gap: 2px; }
  h2 { font-family: var(--font-mono); font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); font-weight: 500; margin: 0 0 4px; }
  .empty { margin: 0; color: var(--ink-soft); max-width: 60ch; }
</style>
