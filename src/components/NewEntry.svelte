<!--
  The empty line at the bottom of a log where you type new entries.
  Type a line, press Enter, keep typing. Prefixes (- o * !) turn into the
  bullet type or signifier as soon as you type the space after them.
  Click the bullet on the left to cycle task → event → note.
-->
<script>
  import { onMount } from 'svelte';
  import { absorbPrefixes, nextType } from '../lib/parse.js';
  import * as act from '../lib/actions.js';

  let {
    where,
    onleave,
    autofocus = false,
    placeholder = 'Add an entry…',
    compact = false,
    defaultType = 'task', // calendar lines start as events
    onadd = null, // optional: handle saving yourself (the future log uses this to spot dates)
    quiet = false, // hide the bullet until you hover or type (for the month calendar's many empty lines)
    headings = false, // lists: "# " at the start makes a subhead
  } = $props();

  const fresh = () => ({ type: defaultType, priority: false, idea: false });

  let value = $state('');
  let pending = $state(fresh());
  let box = $state();

  const glyph = $derived(pending.type === 'heading' ? '#' : pending.type === 'event' ? '○' : pending.type === 'note' ? '–' : '•');

  export function focus() {
    box?.focus();
  }

  // Put the cursor here once, when the page first appears.
  onMount(() => {
    if (autofocus) box?.focus();
  });

  function oninput() {
    value = absorbPrefixes(value, pending, { headings });
  }

  async function onkeydown(e) {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      const text = value.trim();
      if (!text) return;
      // Clear the line *before* saving, so anything you start typing
      // straight away isn't wiped when the save finishes.
      const fields = { ...pending, text, where };
      value = '';
      pending = fresh();
      await (onadd ? onadd(fields) : act.add(fields));
    } else if (e.key === 'Escape' || (e.key === 'ArrowUp' && value === '')) {
      e.preventDefault();
      box.blur();
      onleave?.();
    } else if (e.key === 'Backspace' && value === '' && (pending.type !== defaultType || pending.priority || pending.idea)) {
      // Backspace on an empty line clears the type/signifiers you picked.
      pending = fresh();
    }
  }
</script>

<div class="new" class:compact class:quiet>
  <span class="sig">{pending.priority ? '*' : ''}{pending.idea ? '!' : ''}</span>
  <button class="bullet" title="Bullet type: {pending.type}. Click to change" onclick={() => { pending.type = nextType(pending.type); box.focus(); }}>
    {glyph}
  </button>
  <input
    id="new-entry-{where}"
    bind:this={box}
    bind:value
    {oninput}
    {onkeydown}
    {placeholder}
    autocomplete="off"
    aria-label="New entry"
  />
</div>

<style>
  .new {
    display: grid;
    grid-template-columns: 22px 24px minmax(0, 1fr);
    align-items: center;
    column-gap: 4px;
    min-height: calc(var(--line) * 1.5);
  }
  .sig { font-family: var(--font-mono); color: var(--accent); text-align: center; font-size: 0.9rem; }
  .bullet {
    font-family: var(--font-mono);
    background: none;
    border: none;
    width: 24px;
    height: 24px;
    padding: 0;
    border-radius: 4px;
    color: var(--ink-muted);
    cursor: pointer;
  }
  .bullet:hover { background: var(--select); color: var(--ink); }
  input {
    font: inherit;
    color: inherit;
    background: transparent;
    border: none;
    border-bottom: 1px dashed var(--rule);
    padding: 4px 0;
    outline: none;
    min-width: 0;
  }
  input:focus { border-bottom-color: var(--accent); }
  input::placeholder { color: var(--ink-muted); opacity: 0.8; }

  /* Week view version: smaller, and the dashed line only shows when you're typing. */
  .new.compact { grid-template-columns: 14px 18px minmax(0, 1fr); column-gap: 2px; min-height: var(--line); font-size: 0.88rem; }
  .new.compact .bullet { width: 18px; height: 20px; font-size: 0.85rem; }
  .new.compact input { border-bottom-color: transparent; padding: 2px 0; }
  .new.compact input:focus { border-bottom-color: var(--accent); }
  .new.quiet .bullet { visibility: hidden; }
  .new.quiet:hover .bullet, .new.quiet:focus-within .bullet { visibility: visible; }
</style>
