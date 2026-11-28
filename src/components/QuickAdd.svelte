<!--
  Quick-add: press / or Cmd+K (Ctrl+K on Windows) from anywhere in the app,
  type a thought, press Enter. It lands in today's log and the box closes,
  so you can get straight back to what you were doing.
  (Sending it to a list with @braindump comes with Lists in phase 5.)
-->
<script>
  import { app } from '../lib/app.svelte.js';
  import { dayWhere } from '../lib/db.js';
  import { absorbPrefixes, nextType } from '../lib/parse.js';
  import * as act from '../lib/actions.js';

  let value = $state('');
  let pending = $state({ type: 'task', priority: false, idea: false });
  let box = $state();

  const glyph = $derived(pending.type === 'event' ? '○' : pending.type === 'note' ? '–' : '•');

  $effect(() => {
    box?.focus();
  });

  function close() {
    app.quickAddOpen = false;
  }

  async function onkeydown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      const text = value.trim();
      if (!text) return close();
      const fields = { ...pending, text, where: dayWhere(app.today) };
      close();
      await act.add(fields, { label: 'Added to today' });
    }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" onclick={close}>
  <div class="panel" role="dialog" aria-label="Quick add" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <div class="line">
      <span class="sig">{pending.priority ? '*' : ''}{pending.idea ? '!' : ''}</span>
      <button class="bullet" title="Bullet type: {pending.type}. Click to change" onclick={() => { pending.type = nextType(pending.type); box.focus(); }}>{glyph}</button>
      <input
        bind:this={box}
        bind:value
        oninput={() => (value = absorbPrefixes(value, pending))}
        {onkeydown}
        placeholder="Add to today…"
        autocomplete="off"
        aria-label="Quick add to today"
      />
    </div>
    <p class="hint">
      <kbd>-</kbd> note <kbd>o</kbd> event <kbd>*</kbd> priority <kbd>!</kbd> idea ·
      <kbd>Enter</kbd> save <kbd>Esc</kbd> close
    </p>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(31, 42, 68, 0.12);
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding-top: 14vh;
    z-index: 20;
  }
  .panel {
    width: min(560px, calc(100vw - 32px));
    background: var(--surface);
    border: 1px solid var(--rule);
    border-radius: 10px;
    box-shadow: 0 12px 32px rgba(31, 42, 68, 0.14);
    padding: 14px 18px 10px;
    display: grid;
    gap: 8px;
  }
  .line { display: grid; grid-template-columns: 22px 24px minmax(0, 1fr); align-items: center; column-gap: 4px; }
  .sig { font-family: var(--font-mono); color: var(--accent); text-align: center; }
  .bullet { font-family: var(--font-mono); background: none; border: none; padding: 0; width: 24px; height: 24px; border-radius: 4px; cursor: pointer; }
  .bullet:hover { background: var(--select); }
  input { font: inherit; font-size: 1.1rem; color: inherit; border: none; outline: none; background: transparent; padding: 6px 0; min-width: 0; }
  .hint { margin: 0; font-family: var(--font-mono); font-size: 0.7rem; color: var(--ink-muted); display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
</style>
