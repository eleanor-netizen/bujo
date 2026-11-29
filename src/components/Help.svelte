<!-- The keyboard shortcut cheat sheet. Open it with ? -->
<script>
  import { app } from '../lib/app.svelte.js';
  const close = () => (app.helpOpen = false);
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

  const groups = [
    ['Anywhere', [
      ['/', 'Quick add to today'],
      ['f', 'Search everything'],
      ['d  w', 'Day view / week view'],
      [`${mod} K`, 'Quick add to today (works even while typing)'],
      [`${mod} Z`, 'Undo the last change'],
      ['?', 'Show this list'],
    ]],
    ['Typing an entry', [
      ['. ', 'Start a task (the default)'],
      ['- ', 'Start a note'],
      ['o ', 'Start an event'],
      ['* ', 'Mark as priority'],
      ['! ', 'Mark as an idea'],
      ['# ', 'In a list: start a subhead'],
      ['Enter', 'Save and start the next line'],
      ['Esc or ↑', 'Stop typing and select entries'],
    ]],
    ['Migration session', [
      ['m', 'Migrate to this month'],
      ['t', 'Migrate to today'],
      ['s', 'Schedule for a later date or month'],
      ['d', 'Drop (cancelled, stays visible)'],
      ['k', 'Keep open for next time'],
      ['←', 'Back (undoes the last choice)'],
    ]],
    ['Moving around', [
      ['j  k', 'Next / previous entry (or ↓ ↑)'],
      ['[  ]', 'Previous / next day, week, month or year'],
      ['t', 'Jump back to today (this week, month…)'],
      ['n', 'Type a new entry (day view)'],
      ['drag', 'Move an entry to another day or spot'],
    ]],
    ['On the selected entry', [
      ['x', 'Done / not done'],
      ['c', 'Cancel / restore'],
      ['>', 'Migrate forward a day'],
      ['<', 'Schedule for a date'],
      ['*  !', 'Toggle priority / idea'],
      ['h', 'Special day: show it in blue (holidays)'],
      ['y', 'Calendar line: show it in the Year grid'],
      ['.  o  -', 'Make it a task / event / note'],
      ['Enter', 'Edit the text'],
      ['r', 'Calendar line: how many days it runs, and repeats'],
      ['Delete', 'Delete (you can undo)'],
    ]],
  ];

  function onkeydown(e) {
    if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); close(); }
  }
</script>

<svelte:window {onkeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" onclick={close}>
  <div class="panel" role="dialog" aria-label="Keyboard shortcuts" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <h2 class="hl">Keyboard shortcuts</h2>
    <div class="grid">
      {#each groups as [title, rows]}
        <div>
          <h3>{title}</h3>
          <dl>
            {#each rows as [keys, what]}
              <dt><kbd>{keys}</kbd></dt><dd>{what}</dd>
            {/each}
          </dl>
        </div>
      {/each}
    </div>
    <button class="btn close" onclick={close}>close</button>
  </div>
</div>

<style>
  .backdrop { position: fixed; inset: 0; background: rgba(31, 42, 68, 0.12); display: grid; place-items: center; z-index: 20; padding: 16px; }
  .panel { background: var(--surface); border: 1px solid var(--rule); border-radius: 10px; padding: 20px 28px 18px; width: min(760px, 100%); max-height: 90vh; overflow: auto; display: grid; gap: 12px; box-shadow: 0 12px 32px rgba(31, 42, 68, 0.14); }
  h2 { font-family: var(--font-head); font-size: 1.8rem; margin: 0; justify-self: start; font-weight: 600; }
  h3 { font-family: var(--font-mono); font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); margin: 0 0 6px; font-weight: 500; }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 32px; }
  dl { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; align-items: baseline; font-size: 0.92rem; }
  dt { text-align: right; }
  dd { margin: 0; }
  .close { justify-self: end; }
</style>
