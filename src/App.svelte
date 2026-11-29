<!--
  The whole app: the tab bar along the top, the current tab's page,
  and the pop-ups (quick-add, shortcuts, the undo message).
-->
<script>
  import { onMount } from 'svelte';
  import { liveQuery } from 'dexie';
  import { db, dayWhere, getSetting, setSetting, requestPersistence } from './lib/db.js';
  import { app, startDayWatcher, isTyping, overlayOpen } from './lib/app.svelte.js';
  import { undo } from './lib/undo.svelte.js';
  import DayView from './components/DayView.svelte';
  import WeekView from './components/WeekView.svelte';
  import MonthView from './components/MonthView.svelte';
  import MealsView from './components/MealsView.svelte';
  import YearView from './components/YearView.svelte';
  import Search from './components/Search.svelte';
  import Migration from './components/Migration.svelte';
  import QuickAdd from './components/QuickAdd.svelte';
  import Help from './components/Help.svelte';
  import Toast from './components/Toast.svelte';
  import BackupMenu from './components/BackupMenu.svelte';
  import BackupReminder from './components/BackupReminder.svelte';
  import ListsView from './components/ListsView.svelte';

  const tabs = [
    { id: 'year', label: 'Year' },
    { id: 'month', label: 'Month' },
    { id: 'day', label: 'Week / Day' },
    { id: 'meals', label: 'Meals' },
    { id: 'lists', label: 'Lists' },
    { id: 'trackers', label: 'Trackers' },
  ];

  let storageError = $state(false);
  let openToday = $state(0);

  onMount(async () => {
    try {
      await db.open();
      if (!(await getSetting('firstUsedAt'))) await setSetting('firstUsedAt', Date.now());
      requestPersistence();
    } catch (err) {
      console.error(err);
      storageError = true;
    }
    startDayWatcher();
  });

  // The browser tab title shows how many tasks are still open in today's log.
  $effect(() => {
    const where = dayWhere(app.today);
    const sub = liveQuery(() => db.entries.where('[state+where]').equals(['open', where]).count()).subscribe((n) => (openToday = n));
    return () => sub.unsubscribe();
  });
  $effect(() => {
    document.title = openToday ? `Today · ${openToday} open` : 'Bujo';
  });

  // Shortcuts that work on every tab.
  function onkeydown(e) {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      app.helpOpen = app.searchOpen = false;
      app.quickAddOpen = true;
      return;
    }
    if (overlayOpen() || isTyping(e)) return;
    if (mod && !e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undo();
    } else if (e.key === '/' && !mod) {
      e.preventDefault();
      app.quickAddOpen = true;
    } else if (e.key === '?') {
      e.preventDefault();
      app.helpOpen = true;
    } else if (mod || e.altKey) {
      return;
    } else if (e.key === 'f') {
      e.preventDefault();
      app.searchOpen = true;
    } else if (e.key === 'd' || e.key === 'w') {
      app.tab = 'day';
      app.dayMode = e.key === 'd' ? 'day' : 'week';
    }
  }
</script>

<svelte:window {onkeydown} />

<div class="shell">
  <header class="bar">
    <nav class="tabs" aria-label="Sections">
      {#each tabs as t}
        <button class="tab" class:on={app.tab === t.id} aria-current={app.tab === t.id ? 'page' : undefined} onclick={() => (app.tab = t.id)}>
          {t.label}
        </button>
      {/each}
    </nav>
    <div class="tools">
      <button class="btn" onclick={() => (app.quickAddOpen = true)} title="Quick add (/ or Cmd+K)">+ add <kbd>/</kbd></button>
      <button class="btn" onclick={() => (app.searchOpen = true)} title="Search everything (f)">search <kbd>f</kbd></button>
      <button class="btn" onclick={() => (app.helpOpen = true)} title="Keyboard shortcuts">?</button>
      <BackupMenu />
    </div>
  </header>

  <main class="page">
    <div class="inner" class:wide={!(app.tab === 'day' && app.dayMode === 'day')} class:widest={app.tab === 'day' && app.dayMode === 'week'}>
      {#if storageError}
        <p class="error">
          This browser isn't letting the journal save anything, so entries would be lost when you close the tab.
          This usually happens in a private window. Open the journal in a normal window to use it.
        </p>
      {/if}
      <BackupReminder />

      {#if app.tab === 'day' && app.dayMode === 'week'}
        <WeekView />
      {:else if app.tab === 'day'}
        <DayView />
      {:else if app.tab === 'year'}
        <YearView />
      {:else if app.tab === 'month'}
        <MonthView />
      {:else if app.tab === 'meals'}
        <MealsView />
      {:else}
        {#key app.tab}<ListsView kind={app.tab === 'trackers' ? 'trackers' : 'lists'} />{/key}
      {/if}
    </div>
  </main>
</div>

{#if app.quickAddOpen}<QuickAdd />{/if}
{#if app.helpOpen}<Help />{/if}
{#if app.searchOpen}<Search />{/if}
{#if app.migrationOpen}<Migration />{/if}
<Toast />

<style>
  .shell { min-height: 100%; display: grid; grid-template-rows: auto 1fr; }

  .bar {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    padding: 12px 32px 0;
    border-bottom: 1px solid var(--rule);
    background: var(--paper);
    position: sticky;
    top: 0;
    z-index: 10;
  }
  .tabs { display: flex; }
  .tab {
    font-family: var(--font-mono);
    font-size: 0.78rem;
    text-transform: lowercase;
    color: var(--ink-muted);
    background: none;
    padding: 7px 16px;
    border: 1px solid transparent;
    border-bottom: none;
    border-radius: 6px 6px 0 0;
    margin-bottom: -1px;
    cursor: pointer;
  }
  .tab:hover { color: var(--ink); }
  .tab.on { background: var(--paper); border-color: var(--rule); color: var(--accent); }
  .tools { display: flex; gap: 6px; align-items: center; padding-bottom: 8px; }
  .tools kbd { margin-left: 4px; padding: 0 4px; }

  .page {
    padding: calc(var(--line) * 1.5) 32px calc(var(--line) * 4);
  }
  .inner { max-width: 760px; margin: 0 auto; display: grid; gap: var(--line); }
  .inner.wide { max-width: 1240px; }
  .inner.widest { max-width: 1480px; } /* the week spread plus its unscheduled column */

  .error {
    margin: 0;
    background: var(--warn-bg);
    color: var(--warn-ink);
    border-radius: 8px;
    padding: 10px 14px;
  }
</style>
