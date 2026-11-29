<!--
  A progress tracker: the things you're tracking down the side, the days of
  one month across the top. Click a square to fill it in; click again to
  clear it. Each row shows its total for the month.

  The rows carry over from month to month; the filled squares belong to
  their own month. ‹ › change month. Double-click a row's name to rename
  it; hover a row for ↑ ↓ (reorder) and × (remove, which can be undone).
-->
<script>
  import { liveQuery } from 'dexie';
  import { db } from '../lib/db.js';
  import { app } from '../lib/app.svelte.js';
  import { monthGrid, monthLabel, addMonths, longParts } from '../lib/dates.js';
  import { renameList, deleteList, addRow, renameRow, deleteRow, moveRow, toggleMark } from '../lib/lists.js';

  let { list } = $props();

  // The month on screen, shared with the Trackers overview.
  const ym = $derived(app.trackerMonth);
  const days = $derived(monthGrid(ym).flat().filter((d) => d.startsWith(ym)));
  const rows = $derived(list.rows || []);

  // The filled squares for this month, as a set of "rowId|date".
  let filled = $state(new Set());
  $effect(() => {
    const [id, month] = [list.id, ym];
    const sub = liveQuery(() => db.marks.where('[listId+month]').equals([id, month]).toArray())
      .subscribe((marks) => (filled = new Set(marks.map((m) => `${m.rowId}|${m.date}`))));
    return () => sub.unsubscribe();
  });

  const total = (rowId) => days.filter((d) => filled.has(`${rowId}|${d}`)).length;
  const letter = (d) => longParts(d).weekday.slice(0, 1);
  const weekend = (d) => ['Saturday', 'Sunday'].includes(longParts(d).weekday);

  // ── Adding and renaming rows ───────────────────────────────────────────
  let newRow = $state('');
  async function addKeys(e) {
    if (e.key === 'Enter' && newRow.trim()) {
      e.preventDefault();
      const name = newRow;
      newRow = ''; // clear first, so typing straight on isn't wiped when the save finishes
      await addRow(list, name);
    }
  }

  let editingRow = $state(null);
  let draftRow = $state('');
  function startRowEdit(r) {
    editingRow = r.id;
    draftRow = r.name;
  }
  function finishRowEdit(save) {
    if (save) renameRow(list, editingRow, draftRow);
    editingRow = null;
  }
  const focusOnMount = (node) => { node.focus(); node.select(); };

  // ── List title ─────────────────────────────────────────────────────────
  let renaming = $state(false);
  let draftName = $state('');
  let confirmingDelete = $state(false);
  function finishRename(save) {
    if (save) renameList(list, draftName);
    renaming = false;
  }
</script>

<section class="tracker">
  <header class="head">
    {#if renaming}
      <input
        class="title-edit"
        use:focusOnMount
        bind:value={draftName}
        onkeydown={(e) => { if (e.key === 'Enter') finishRename(true); if (e.key === 'Escape') finishRename(false); }}
        onblur={() => finishRename(true)}
        aria-label="Tracker name"
      />
    {:else}
      <h1 class="title"><button class="hl" onclick={() => { renaming = true; draftName = list.name; }} title="Click to rename">{list.name}</button></h1>
    {/if}
    <span class="kind">progress tracker</span>
    <span class="spacer"></span>
    <nav class="nav">
      <button class="btn" onclick={() => (app.trackerMonth = addMonths(ym, -1))} title="Previous month">‹</button>
      <span class="month">{monthLabel(ym)}</span>
      <button class="btn" onclick={() => (app.trackerMonth = addMonths(ym, 1))} title="Next month">›</button>
      {#if ym !== app.today.slice(0, 7)}<button class="btn primary" onclick={() => (app.trackerMonth = app.today.slice(0, 7))}>this month</button>{/if}
    </nav>
    {#if confirmingDelete}
      <span class="confirm">
        delete this tracker?
        <button class="btn primary" onclick={() => deleteList(list)}>delete</button>
        <button class="btn" onclick={() => (confirmingDelete = false)}>cancel</button>
      </span>
    {:else}
      <button class="btn" onclick={() => (confirmingDelete = true)}>delete…</button>
    {/if}
  </header>

  <div class="scroll">
    <table>
      <thead>
        <tr>
          <th class="rowname"></th>
          {#each days as d (d)}
            <th class:weekend={weekend(d)} class:today={d === app.today}>
              <span class="dl">{letter(d)}</span>
              <span class="dn">{Number(d.slice(8))}</span>
            </th>
          {/each}
          <th class="tot">total</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as r, i (r.id)}
          <tr>
            <td class="rowname">
              {#if editingRow === r.id}
                <input
                  class="rowedit"
                  use:focusOnMount
                  bind:value={draftRow}
                  onkeydown={(e) => { if (e.key === 'Enter') finishRowEdit(true); if (e.key === 'Escape') finishRowEdit(false); }}
                  onblur={() => finishRowEdit(true)}
                  aria-label="Row name"
                />
              {:else}
                <span class="rn" ondblclick={() => startRowEdit(r)} role="button" tabindex="0" onkeydown={(e) => e.key === 'Enter' && startRowEdit(r)} title="Double-click to rename">{r.name}</span>
                <span class="rowtools">
                  <button onclick={() => moveRow(list, r.id, -1)} disabled={i === 0} title="Move up">↑</button>
                  <button onclick={() => moveRow(list, r.id, 1)} disabled={i === rows.length - 1} title="Move down">↓</button>
                  <button onclick={() => deleteRow(list, r.id)} title="Remove this row">×</button>
                </span>
              {/if}
            </td>
            {#each days as d (d)}
              {@const on = filled.has(`${r.id}|${d}`)}
              <td class:weekend={weekend(d)} class:today={d === app.today}>
                <button
                  class="sq"
                  class:on
                  aria-pressed={on}
                  aria-label="{r.name}, {d}"
                  onclick={() => toggleMark(list.id, r.id, d)}
                ></button>
              </td>
            {/each}
            <td class="tot">{total(r.id)}</td>
          </tr>
        {/each}
        <tr class="addrow">
          <td class="rowname" colspan={days.length + 2}>
            <input bind:value={newRow} onkeydown={addKeys} placeholder={rows.length ? 'add another thing to track…' : 'What do you want to track? e.g. Walk, Read, Water'} aria-label="Add a row" />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</section>

<style>
  .tracker { display: grid; gap: var(--line); }
  .head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .title { margin: 0; font-family: var(--font-head); font-weight: 600; font-size: 2.4rem; line-height: 1.1; }
  .title button { font: inherit; background: none; border: none; padding: 0 0.35em; margin: 0 -0.35em; cursor: text; color: inherit; }
  .title-edit { font-family: var(--font-head); font-weight: 600; font-size: 2.4rem; line-height: 1.1; border: none; border-bottom: 1px solid var(--accent); background: transparent; outline: none; color: inherit; }
  .kind { font-family: var(--font-mono); font-size: 0.72rem; color: var(--ink-muted); }
  .spacer { flex: 1; }
  .nav { display: flex; gap: 6px; align-items: center; }
  .month { font-family: var(--font-mono); font-size: 0.78rem; min-width: 110px; text-align: center; }
  .confirm { display: flex; gap: 6px; align-items: center; font-family: var(--font-mono); font-size: 0.72rem; color: var(--ink-muted); }

  .scroll { overflow-x: auto; }
  table { border-collapse: separate; border-spacing: 2px; }
  th { font-family: var(--font-mono); font-weight: 400; color: var(--ink-muted); padding: 0 0 4px; }
  th .dl { display: block; font-size: 0.58rem; }
  th .dn { display: block; font-size: 0.66rem; font-variant-numeric: tabular-nums; }
  th.today .dn { color: var(--accent); font-weight: 500; }
  th.weekend { opacity: 0.7; }
  .rowname { text-align: left; min-width: 160px; max-width: 220px; padding-right: 10px; white-space: nowrap; position: relative; }
  .rn { cursor: default; }
  .rowtools { visibility: hidden; margin-left: 6px; }
  tr:hover .rowtools { visibility: visible; }
  .rowtools button { background: none; border: none; font-family: var(--font-mono); font-size: 0.72rem; color: var(--ink-muted); cursor: pointer; padding: 0 2px; }
  .rowtools button:hover:not(:disabled) { color: var(--accent); }
  .rowtools button:disabled { opacity: 0.3; cursor: default; }
  .rowedit, .addrow input { font: inherit; border: none; border-bottom: 1px solid var(--accent); background: transparent; outline: none; padding: 2px 0; color: inherit; width: 100%; }
  .addrow input { border-bottom: 1px dashed var(--rule); max-width: 420px; }
  .addrow input:focus { border-bottom-color: var(--accent); }

  /* The squares. */
  td { padding: 0; }
  .sq {
    display: block;
    width: 20px;
    height: 20px;
    border-radius: 4px;
    border: 1px solid var(--rule);
    background: var(--surface);
    cursor: pointer;
    padding: 0;
  }
  .sq:hover { border-color: var(--accent); }
  .sq.on { background: var(--accent); border-color: var(--accent); }
  td.today .sq:not(.on) { border-color: var(--accent); }
  .tot { font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); padding-left: 8px; text-align: right; font-variant-numeric: tabular-nums; }
</style>
