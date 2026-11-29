<!--
  A brain dump or plain list.

  Brain dump: a freeform rapid log with no dates. Prefixes, signifiers,
  keyboard moves and dragging work like a day page. Select a line and press
  < (or click <) to send it to a day or month: it becomes a task, a copy
  lands there, and the original stays here marked <.

  Plain list: a simple checklist (☐ / ☑). "hide done" tucks away finished items.

  Click the title to rename the list.
-->
<script>
  import { tick } from 'svelte';
  import { liveQuery } from 'dexie';
  import { db, listWhere } from '../lib/db.js';
  import { app, isTyping, overlayOpen } from '../lib/app.svelte.js';
  import { TEMPLATES, renameList, deleteList, updateList } from '../lib/lists.js';
  import { EntrySelection } from '../lib/selection.svelte.js';
  import DropList from './DropList.svelte';
  import NewEntry from './NewEntry.svelte';

  let { list } = $props();

  let entries = $state([]);
  $effect(() => {
    const where = listWhere(list.id);
    const sub = liveQuery(() => db.entries.where('where').equals(where).sortBy('order')).subscribe((v) => (entries = v));
    return () => sub.unsubscribe();
  });

  const isPlain = $derived(list.template === 'plain');
  const finished = (e) => e.type === 'task' && (e.state === 'done' || e.state === 'cancelled');
  const shown = $derived(isPlain && list.hideDone ? entries.filter((e) => !finished(e)) : entries);
  const hiddenCount = $derived(entries.length - shown.length);

  const sel = new EntrySelection(() => shown);
  let line = $state();

  $effect(() => {
    if (app.focusId && shown.some((e) => e.id === app.focusId)) {
      sel.selectedId = app.focusId;
      app.focusId = null;
    }
  });

  function onkeydown(e) {
    if (app.tab !== 'lists' || overlayOpen()) return;
    if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'n' || e.key === 'a') { e.preventDefault(); sel.selectedId = null; line?.focus(); return; }
    sel.handleKey(e);
  }

  // ── Renaming and deleting ──────────────────────────────────────────────
  let renaming = $state(false);
  let draftName = $state('');
  let nameBox = $state();
  function startRename() {
    renaming = true;
    draftName = list.name;
    tick().then(() => { nameBox?.focus(); nameBox?.select(); });
  }
  function finishRename(save) {
    if (save) renameList(list, draftName);
    renaming = false;
  }
  let confirmingDelete = $state(false);
</script>

<svelte:window {onkeydown} onclick={(e) => sel.clickAway(e)} />

<section class="page">
  <header class="head">
    {#if renaming}
      <input
        class="title-edit"
        bind:this={nameBox}
        bind:value={draftName}
        onkeydown={(e) => { if (e.key === 'Enter') finishRename(true); if (e.key === 'Escape') finishRename(false); }}
        onblur={() => finishRename(true)}
        aria-label="List name"
      />
    {:else}
      <h1 class="title"><button class="hl" onclick={startRename} title="Click to rename">{list.name}</button></h1>
    {/if}
    <span class="kind">{TEMPLATES[list.template].label.toLowerCase()}</span>
    <span class="spacer"></span>
    {#if isPlain}
      <button class="btn" class:primary={list.hideDone} aria-pressed={!!list.hideDone} onclick={() => updateList(list.id, { hideDone: !list.hideDone })}>
        {list.hideDone ? `show done${hiddenCount ? ` (${hiddenCount})` : ''}` : 'hide done'}
      </button>
    {/if}
    {#if confirmingDelete}
      <span class="confirm">
        delete this list and everything in it?
        <button class="btn primary" onclick={() => deleteList(list)}>delete</button>
        <button class="btn" onclick={() => (confirmingDelete = false)}>cancel</button>
      </span>
    {:else}
      <button class="btn" onclick={() => (confirmingDelete = true)}>delete list…</button>
    {/if}
  </header>

  <div class="body">
    {#if !entries.length}
      <p class="empty">
        {isPlain ? 'An empty list. Add the first item below.' : 'An empty page. Start typing below. Press < on any line to send it to a day or month.'}
      </p>
    {/if}
    <DropList entries={shown} where={listWhere(list.id)} selection={sel} checkbox={isPlain} />
    <NewEntry bind:this={line} where={listWhere(list.id)} placeholder={isPlain ? 'Add an item… (# for a subhead)' : 'Add a line… (# for a subhead)'} autofocus={true} headings={true} />
  </div>
</section>

<style>
  .page { display: grid; gap: var(--line); max-width: 760px; }
  .head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .title { margin: 0; font-family: var(--font-head); font-weight: 600; font-size: 2.4rem; line-height: 1.1; }
  .title button { font: inherit; background: none; border: none; padding: 0 0.35em; margin: 0 -0.35em; cursor: text; color: inherit; }
  .title-edit { font-family: var(--font-head); font-weight: 600; font-size: 2.4rem; line-height: 1.1; border: none; border-bottom: 1px solid var(--accent); background: transparent; outline: none; color: inherit; min-width: 0; }
  .kind { font-family: var(--font-mono); font-size: 0.72rem; color: var(--ink-muted); }
  .spacer { flex: 1; }
  .confirm { display: flex; gap: 6px; align-items: center; font-family: var(--font-mono); font-size: 0.72rem; color: var(--ink-muted); }
  .body { display: grid; gap: 4px; }
  .empty { margin: 0; color: var(--ink-muted); }
</style>
