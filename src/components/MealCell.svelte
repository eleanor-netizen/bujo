<!--
  One square of the meal grid (a day × breakfast / lunch / dinner / snacks).

  Click the empty line and type; Enter adds another line in the same square.
  Double-click a meal to change it (clear it to remove it); hover for ×.
  Drag meals between squares, or drop one from anywhere.
-->
<script>
  import { tick } from 'svelte';
  import * as act from '../lib/actions.js';
  import { dropZone } from '../lib/dropzone.js';

  let { where, meals, isToday = false } = $props();

  let value = $state('');
  let editingId = $state(null);
  let draft = $state('');

  async function add(e) {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    const text = value.trim();
    if (!text) return;
    value = ''; // clear first, so typing straight on isn't wiped when the save finishes
    await act.add({ type: 'note', text, where });
  }

  async function startEdit(m) {
    editingId = m.id;
    draft = m.text;
    await tick();
  }

  function finishEdit(m, save) {
    if (save) {
      if (draft.trim()) act.editText(m, draft);
      else act.remove(m); // cleared → removed (and can be undone)
    }
    editingId = null;
  }

  const focusOnMount = (node) => { node.focus(); node.select(); };

  function ondragstart(e, m) {
    e.dataTransfer.setData('application/x-bujo-entry', m.id);
    e.dataTransfer.effectAllowed = 'move';
  }
</script>

<div class="cell" class:today={isToday} use:dropZone={() => ({ where, siblings: meals })}>
  {#each meals as m (m.id)}
    {#if editingId === m.id}
      <input
        class="edit"
        use:focusOnMount
        bind:value={draft}
        onkeydown={(e) => { if (e.key === 'Enter') finishEdit(m, true); if (e.key === 'Escape') finishEdit(m, false); }}
        onblur={() => finishEdit(m, true)}
        aria-label="Edit meal"
      />
    {:else}
      <div class="meal" draggable="true" ondragstart={(e) => ondragstart(e, m)} ondblclick={() => startEdit(m)} title="Double-click to change, drag to move" role="listitem">
        <span class="t" class:marker={m.priority}>{m.text}</span>
        <button class="x" onclick={() => act.remove(m)} title="Remove">×</button>
      </div>
    {/if}
  {/each}
  <input class="add" bind:value onkeydown={add} placeholder={meals.length ? '' : '+'} aria-label="Add a meal" autocomplete="off" />
</div>

<style>
  .cell {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-height: calc(var(--line) * 2.5);
    padding: 6px 8px;
    border: 1px solid var(--rule);
    border-radius: 7px;
    background: var(--paper-glass);
    min-width: 0;
  }
  .cell.today { border-color: var(--accent); }
  .cell:global(.drop-over) { box-shadow: 0 0 0 1.5px var(--accent); }

  .meal { display: flex; align-items: baseline; gap: 4px; font-size: 0.9rem; line-height: 1.35; cursor: grab; border-radius: 4px; }
  .meal:hover { background: var(--select); }
  .t { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .x { visibility: hidden; background: none; border: none; color: var(--ink-muted); cursor: pointer; font-family: var(--font-mono); padding: 0 2px; }
  .meal:hover .x { visibility: visible; }
  .x:hover { color: var(--accent); }

  .add, .edit {
    font: inherit;
    font-size: 0.9rem;
    border: none;
    border-bottom: 1px solid transparent;
    background: transparent;
    outline: none;
    padding: 2px 0;
    color: inherit;
    min-width: 0;
    width: 100%;
  }
  .add::placeholder { color: var(--ink-muted); opacity: 0.6; }
  .add:focus, .edit { border-bottom-color: var(--accent); }
</style>
