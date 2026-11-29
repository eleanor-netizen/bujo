<!--
  The index: made for you, never edited by hand. It links to every list,
  and to every month that has something in it (newest first).
-->
<script>
  import { liveQuery } from 'dexie';
  import { db, listWhere } from '../lib/db.js';
  import { openList, openMonth } from '../lib/app.svelte.js';
  import { monthLabel } from '../lib/dates.js';
  import { TEMPLATES } from '../lib/lists.js';

  let { lists, counts } = $props();

  // Count entries per month across day pages, calendar lines and monthly task lists.
  let months = $state([]);
  $effect(() => {
    const sub = liveQuery(async () => {
      const c = {};
      for (const prefix of ['day:', 'cal:', 'month:']) {
        await db.entries.where('where').startsWith(prefix).each((e) => {
          const ym = e.where.slice(prefix.length, prefix.length + 7);
          c[ym] = (c[ym] || 0) + 1;
        });
      }
      return Object.entries(c).sort((a, b) => b[0].localeCompare(a[0]));
    }).subscribe((v) => (months = v));
    return () => sub.unsubscribe();
  });

  const byYear = $derived(months.reduce((acc, [ym, n]) => {
    const y = ym.slice(0, 4);
    (acc[y] ||= []).push([ym, n]);
    return acc;
  }, {}));
</script>

<section class="index">
  <h1 class="hl">Index</h1>

  <div class="cols">
    <div>
      <h2>Collections</h2>
      {#if lists.length}
        <ul>
          {#each lists as l (l.id)}
            <li>
              <button onclick={() => openList(l.id)}>
                <span class="glyph">{TEMPLATES[l.template].glyph}</span>
                <span class="name">{l.name}</span>
                <span class="dots"></span>
                <span class="n">{l.template === 'tracker' ? `${l.rows?.length || 0} rows` : counts[listWhere(l.id)] || 0}</span>
              </button>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="empty">No lists yet. Make one with “+ New list”.</p>
      {/if}
    </div>

    <div>
      <h2>Months</h2>
      {#if months.length}
        {#each Object.keys(byYear).sort().reverse() as y}
          <h3>{y}</h3>
          <ul>
            {#each byYear[y] as [ym, n] (ym)}
              <li>
                <button onclick={() => openMonth(ym)}>
                  <span class="glyph"></span>
                  <span class="name">{monthLabel(ym).split(' ')[0]}</span>
                  <span class="dots"></span>
                  <span class="n">{n}</span>
                </button>
              </li>
            {/each}
          </ul>
        {/each}
      {:else}
        <p class="empty">Months appear here once they have entries.</p>
      {/if}
    </div>
  </div>
</section>

<style>
  .index { display: grid; gap: var(--line); }
  h1 { font-family: var(--font-head); font-size: 2.4rem; font-weight: 600; margin: 0; justify-self: start; line-height: 1.1; }
  .cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 48px; }
  h2 { font-family: var(--font-mono); font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); font-weight: 500; margin: 0 0 8px; }
  h3 { font-family: var(--font-mono); font-size: 0.72rem; color: var(--ink-muted); font-weight: 400; margin: 12px 0 4px; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  li button {
    width: 100%;
    display: grid;
    grid-template-columns: auto auto minmax(20px, 1fr) auto;
    align-items: baseline;
    gap: 8px;
    background: none;
    border: none;
    padding: 3px 6px;
    border-radius: 5px;
    cursor: pointer;
    text-align: left;
    font-size: 1rem;
  }
  li button:hover { background: var(--select); }
  /* Dot leaders, like a contents page. */
  .dots { border-bottom: 1px dotted var(--ink-muted); opacity: 0.5; transform: translateY(-4px); }
  .glyph { font-family: var(--font-mono); color: var(--accent); width: 16px; text-align: center; }
  .n { font-family: var(--font-mono); font-size: 0.72rem; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
  .empty { margin: 0; color: var(--ink-muted); }
</style>
