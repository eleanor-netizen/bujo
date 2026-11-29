<!--
  Search: press f (or click "search") from anywhere.
  Type words to find entries; the chips narrow it to open tasks, events,
  ideas and so on (a chip alone, with no words, lists all of them).
  ↑/↓ to move through results, Enter to open the day it's on.
-->
<script>
  import { liveQuery } from 'dexie';
  import { db, isDayWhere, dateOfWhere } from '../lib/db.js';
  import { app, openDay, openMonth, openList, openMeals } from '../lib/app.svelte.js';
  import { search, FILTERS, placeLabel } from '../lib/search.js';
  import { isSpecial } from '../lib/spans.js';

  let query = $state('');
  let filter = $state('all');
  let all = $state([]);
  let active = $state(0);
  let box = $state();
  let listEl = $state();

  // Load every entry while the search box is open (kept live, so results update as you edit).
  $effect(() => {
    const sub = liveQuery(() => db.entries.toArray()).subscribe((v) => (all = v));
    return () => sub.unsubscribe();
  });

  $effect(() => {
    box?.focus();
  });

  const results = $derived(search(all, query, filter));

  // List names, so results say "Reading list" rather than "a list".
  let listNames = $state({});
  $effect(() => {
    const sub = liveQuery(() => db.lists.toArray()).subscribe((v) => (listNames = Object.fromEntries(v.map((l) => [`list:${l.id}`, l.name]))));
    return () => sub.unsubscribe();
  });
  const placeOf = (e) => listNames[e.where] ?? placeLabel(e.where, app.today, e.endDate);

  // Reset the highlighted result when the search changes.
  $effect(() => {
    query; filter;
    active = 0;
  });

  $effect(() => {
    listEl?.children[active]?.scrollIntoView({ block: 'nearest' });
  });

  function close() {
    app.searchOpen = false;
  }

  function open(entry) {
    const w = entry.where;
    if (isDayWhere(w) || w.startsWith('cal:')) {
      openDay(dateOfWhere(w));
      app.focusId = entry.id;
    } else if (w.startsWith('list:')) {
      openList(w.slice(5));
      app.focusId = entry.id;
    } else if (w.startsWith('meal:')) {
      openMeals(w.slice(5, 15));
    } else if (w === 'backlog') {
      app.tab = 'day';
      app.dayMode = 'week';
      app.focusId = entry.id;
    } else if (w.startsWith('month:')) {
      openMonth(dateOfWhere(w));
      app.focusId = entry.id;
    }
    close();
  }

  function onkeydown(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(results.length - 1, active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); }
    else if (e.key === 'Enter' && results[active]) { e.preventDefault(); open(results[active].entry); }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" onclick={close}>
  <div class="panel" role="dialog" aria-label="Search" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <input
      bind:this={box}
      bind:value={query}
      {onkeydown}
      placeholder="Search your journal…"
      autocomplete="off"
      aria-label="Search"
    />
    <div class="chips" role="group" aria-label="Show only">
      {#each Object.entries(FILTERS) as [key, f]}
        <button class="btn" class:primary={filter === key} aria-pressed={filter === key} onclick={() => { filter = key; box.focus(); }}>{f.label}</button>
      {/each}
    </div>

    {#if results.length}
      <ul class="results" bind:this={listEl}>
        {#each results as r, i (r.entry.id)}
          <li>
            <button class="result {r.entry.type} {r.entry.state ?? ''}" class:special={isSpecial(r.entry)} class:active={i === active} onclick={() => open(r.entry)} onmouseenter={() => (active = i)}>
              <span class="sig">{r.entry.priority ? '*' : ''}{r.entry.idea ? '!' : ''}</span>
              <span class="glyph">{r.glyph}</span>
              <span class="text">{#each r.parts as p}{#if p.match}<mark>{p.text}</mark>{:else}{p.text}{/if}{/each}</span>
              <span class="where">
                {placeOf(r.entry)}{#if r.entry.repeat}&nbsp;↻{/if}{#if r.entry.movedFrom}<span class="from">&nbsp;· from {placeLabel(r.entry.movedFrom.where, app.today)}</span>{/if}
              </span>
            </button>
          </li>
        {/each}
      </ul>
      <p class="foot">{results.length === 100 ? 'Showing the 100 most recent matches' : `${results.length} found`} · <kbd>↑</kbd><kbd>↓</kbd> move · <kbd>Enter</kbd> open · <kbd>Esc</kbd> close</p>
    {:else if query.trim() || filter !== 'all'}
      <p class="none">Nothing matches that.</p>
    {:else}
      <p class="none">Type a word or two, or pick a filter above.</p>
    {/if}
  </div>
</div>

<style>
  .backdrop { position: fixed; inset: 0; background: rgba(31, 42, 68, 0.12); display: flex; justify-content: center; align-items: flex-start; padding: 10vh 16px 16px; z-index: 20; }
  .panel {
    width: min(680px, 100%);
    max-height: 76vh;
    background: var(--surface);
    border: 1px solid var(--rule);
    border-radius: 10px;
    box-shadow: 0 12px 32px rgba(31, 42, 68, 0.14);
    padding: 14px 18px 10px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  input { font: inherit; font-size: 1.1rem; color: inherit; border: none; border-bottom: 1px solid var(--rule); outline: none; background: transparent; padding: 6px 0; }
  input:focus { border-bottom-color: var(--accent); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .results { list-style: none; margin: 0; padding: 0; overflow-y: auto; min-height: 0; }
  .result {
    width: 100%;
    display: grid;
    grid-template-columns: 18px 22px minmax(0, 1fr) auto;
    align-items: baseline;
    gap: 4px;
    text-align: left;
    background: none;
    border: none;
    border-radius: 6px;
    padding: 5px 8px;
    cursor: pointer;
  }
  .result.active { background: var(--select); }
  .sig { font-family: var(--font-mono); color: var(--accent); font-size: 0.85rem; text-align: center; }
  .glyph { font-family: var(--font-mono); text-align: center; }
  .text { min-width: 0; overflow-wrap: anywhere; }
  .done .text, .cancelled .text { color: var(--ink-muted); }
  .cancelled .text { text-decoration: line-through; }
  .note .text { color: var(--ink-soft); }
  .special .text, .special .glyph { color: var(--ink-special); }
  mark { background: var(--highlighter); color: inherit; border-radius: 2px; }
  .where { font-family: var(--font-mono); font-size: 0.7rem; color: var(--ink-muted); white-space: nowrap; padding-left: 10px; }
  .none, .foot { margin: 0; color: var(--ink-muted); font-size: 0.85rem; }
  .foot { font-family: var(--font-mono); font-size: 0.7rem; display: flex; gap: 4px; align-items: center; flex-wrap: wrap; }
</style>
