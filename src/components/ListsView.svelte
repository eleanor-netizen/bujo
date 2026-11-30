<!--
  The Lists tab and the Trackers tab share this screen (`kind` says which).

  Left: "Overview" first, then every list (or tracker). Drag them to
  reorder; in the Lists tab, drop an entry from anywhere onto a list's name
  to move it there. "+ New …" asks for a name (and, for lists, a template).
  Right: the overview of cards, or whichever one is open.
-->
<script>
  import { tick } from 'svelte';
  import { liveQuery } from 'dexie';
  import { db, listWhere } from '../lib/db.js';
  import { app, openList, openTracker } from '../lib/app.svelte.js';
  import { TEMPLATES, createList, moveList } from '../lib/lists.js';
  import { dropZone } from '../lib/dropzone.js';
  import ListOverview from './ListOverview.svelte';
  import IdeasPage from './IdeasPage.svelte';
  import ListPage from './ListPage.svelte';
  import TrackerPage from './TrackerPage.svelte';

  let { kind } = $props(); // 'lists' | 'trackers'
  const isTrackers = $derived(kind === 'trackers');
  const openOne = (id) => (isTrackers ? openTracker(id) : openList(id));
  const openId = $derived(isTrackers ? app.trackerId : app.listId);
  const clearOpen = () => (isTrackers ? (app.trackerId = null) : (app.listId = null));

  let all = $state([]);
  let counts = $state({});
  $effect(() => {
    const a = liveQuery(() => db.lists.orderBy('order').toArray()).subscribe((v) => (all = v));
    // How many lines each list has (for the sidebar).
    const b = liveQuery(async () => {
      const rows = await db.entries.where('where').startsWith('list:').toArray();
      const c = {};
      for (const r of rows) if (r.type !== 'heading') c[r.where] = (c[r.where] || 0) + 1; // subheads don't count
      return c;
    }).subscribe((v) => (counts = v));
    return () => { a.unsubscribe(); b.unsubscribe(); };
  });

  const lists = $derived(all.filter((l) => (l.template === 'tracker') === isTrackers));
  const open = $derived(lists.find((l) => l.id === openId) ?? null);
  const showIdeas = $derived(!isTrackers && openId === 'ideas'); // the Ideas page (not a real list)

  // How many ideas there are, for the sidebar.
  let ideaCount = $state(0);
  $effect(() => {
    const sub = liveQuery(() => db.entries.filter((e) => !!e.idea && !e.movedTo).count()).subscribe((n) => (ideaCount = n));
    return () => sub.unsubscribe();
  });

  // If the open one was deleted (here or in another tab), fall back to the overview.
  // (Ask the database rather than the list above, which can lag a moment
  // behind one you've only just created.)
  $effect(() => {
    const id = openId;
    if (id && id !== 'ideas' && !open) {
      db.lists.get(id).then((found) => {
        if (!found && openId === id) clearOpen();
      });
    }
  });

  // ── New list / tracker ─────────────────────────────────────────────────
  let creating = $state(false);
  let newName = $state('');
  let newTemplate = $state('braindump');
  let nameBox = $state();
  const listTemplates = Object.entries(TEMPLATES).filter(([k]) => k !== 'tracker');

  async function startCreate() {
    creating = true;
    newName = '';
    newTemplate = isTrackers ? 'tracker' : 'braindump';
    await tick(); // wait for the form to appear, then put the cursor in it
    nameBox?.focus();
  }

  async function finishCreate() {
    const id = await createList(newName, isTrackers ? 'tracker' : newTemplate);
    creating = false;
    openOne(id);
  }

  function createKeys(e) {
    if (e.key === 'Enter') { e.preventDefault(); finishCreate(); }
    if (e.key === 'Escape') { e.preventDefault(); creating = false; }
  }

  // ── Reordering by dragging ─────────────────────────────────────────────
  const LIST_DRAG = 'application/x-bujo-list';
  let dragOver = $state(null);
  function listDragStart(e, list) {
    e.dataTransfer.setData(LIST_DRAG, list.id);
    e.dataTransfer.effectAllowed = 'move';
  }
  function listDragOver(e, list) {
    if (!e.dataTransfer.types.includes(LIST_DRAG)) return;
    e.preventDefault();
    e.stopPropagation();
    dragOver = list.id;
  }
  async function listDrop(e, list) {
    if (!e.dataTransfer.types.includes(LIST_DRAG)) return;
    e.preventDefault();
    e.stopPropagation();
    dragOver = null;
    await moveList(e.dataTransfer.getData(LIST_DRAG), list.id, lists);
  }
</script>

<section class="lists">
  <aside class="side" aria-label={isTrackers ? 'Trackers' : 'Lists'}>
    <button class="item overview" class:on={!open && !showIdeas} onclick={() => openOne(null)}>
      <span class="glyph">▤</span><span class="name">Overview</span>
    </button>
    {#if !isTrackers}
      <!-- Builds itself from every line marked ! -->
      <button class="item auto" class:on={showIdeas} onclick={() => openList('ideas')} title="Every line marked ! in your journal">
        <span class="glyph">!</span><span class="name">Ideas</span>
        {#if ideaCount}<span class="count">{ideaCount}</span>{/if}
      </button>
    {/if}

    <div class="sep"></div>

    {#each lists as list (list.id)}
      <button
        class="item"
        class:on={open?.id === list.id}
        class:before={dragOver === list.id}
        draggable="true"
        ondragstart={(e) => listDragStart(e, list)}
        ondragover={(e) => listDragOver(e, list)}
        ondragleave={() => dragOver === list.id && (dragOver = null)}
        ondrop={(e) => listDrop(e, list)}
        use:dropZone={isTrackers ? null : async () => ({ where: listWhere(list.id), siblings: await db.entries.where('where').equals(listWhere(list.id)).sortBy('order') })}
        onclick={() => openOne(list.id)}
        title={TEMPLATES[list.template].label}
      >
        <span class="glyph">{TEMPLATES[list.template].glyph}</span>
        <span class="name">{list.name}</span>
        {#if !isTrackers && counts[listWhere(list.id)]}<span class="count">{counts[listWhere(list.id)]}</span>{/if}
      </button>
    {/each}

    {#if creating}
      <div class="create">
        <input bind:this={nameBox} bind:value={newName} onkeydown={createKeys} placeholder={isTrackers ? 'Name, e.g. Habits' : 'Name, e.g. Reading list'} aria-label="Name" />
        {#if !isTrackers}
          {#each listTemplates as [key, t]}
            <label class="tpl" class:on={newTemplate === key}>
              <input type="radio" name="template" value={key} bind:group={newTemplate} />
              <span class="tname"><span class="glyph">{t.glyph}</span> {t.label}</span>
              <span class="blurb">{t.blurb}</span>
            </label>
          {/each}
        {:else}
          <span class="blurb">{TEMPLATES.tracker.blurb}</span>
        {/if}
        <div class="row">
          <button class="btn primary" onclick={finishCreate}>create</button>
          <button class="btn" onclick={() => (creating = false)}>cancel</button>
        </div>
      </div>
    {:else}
      <button class="btn new" onclick={startCreate}>+ New {isTrackers ? 'tracker' : 'list'}</button>
    {/if}
  </aside>

  <div class="main">
    {#if showIdeas}
      <IdeasPage />
    {:else if !open}
      <ListOverview {kind} {lists} {counts} onopen={openOne} oncreate={startCreate} />
    {:else if open.template === 'tracker'}
      {#key open.id}<TrackerPage list={open} />{/key}
    {:else}
      {#key open.id}<ListPage list={open} />{/key}
    {/if}
  </div>
</section>

<style>
  .lists { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 40px; align-items: start; }
  .side { display: grid; gap: 2px; position: sticky; top: 72px; }
  .item {
    display: grid;
    grid-template-columns: 20px minmax(0, 1fr) auto;
    align-items: center;
    gap: 6px;
    text-align: left;
    padding: 5px 8px;
    border: none;
    border-radius: 6px;
    background: none;
    cursor: pointer;
    font-size: 0.98rem;
  }
  .item:hover { background: var(--select); }
  .item.on { background: var(--select); box-shadow: inset 2px 0 0 var(--accent); }
  .item.before { box-shadow: inset 0 2px 0 var(--accent); }
  .item:global(.drop-over) { box-shadow: 0 0 0 1.5px var(--accent); }
  .glyph { font-family: var(--font-mono); color: var(--accent); text-align: center; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .count { font-family: var(--font-mono); font-size: 0.68rem; color: var(--ink-muted); }
  .overview .name, .auto .name { font-family: var(--font-head); font-size: 1.3rem; font-weight: 600; }
  .sep { height: 1px; background: var(--rule); margin: 6px 0; }
  .new { justify-self: start; margin-top: 8px; }

  .create { display: grid; gap: 6px; margin-top: 8px; padding: 10px; border: 1px solid var(--rule); border-radius: 8px; background: var(--surface); }
  .create input:not([type='radio']) { font: inherit; border: none; border-bottom: 1px solid var(--accent); outline: none; padding: 4px 0; background: transparent; }
  .tpl { display: grid; gap: 1px; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--rule); cursor: pointer; }
  .tpl.on { border-color: var(--accent); background: var(--select); }
  .tpl input { position: absolute; opacity: 0; pointer-events: none; }
  .tname { font-size: 0.92rem; }
  .blurb { font-size: 0.74rem; color: var(--ink-muted); line-height: 1.3; }
  .row { display: flex; gap: 6px; }
  .main { min-width: 0; }
</style>
