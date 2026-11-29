<!--
  Quick-add: press / or Cmd+K (Ctrl+K on Windows) from anywhere in the app,
  type a thought, press Enter. It lands in today's log and the box closes,
  so you can get straight back to what you were doing.

  To send it to a list instead, type @ and part of the list's name
  ("@brain"): a menu appears; ↑ ↓ and Enter (or Tab) pick one. You can also
  just type the whole thing ("Buy stamps @errands") and press Enter.
-->
<script>
  import { liveQuery } from 'dexie';
  import { app } from '../lib/app.svelte.js';
  import { db, dayWhere, listWhere } from '../lib/db.js';
  import { absorbPrefixes, nextType } from '../lib/parse.js';
  import { TEMPLATES, matchList } from '../lib/lists.js';
  import * as act from '../lib/actions.js';

  let value = $state('');
  let pending = $state({ type: 'task', priority: false, idea: false });
  let box = $state();
  let target = $state(null); // the list this will go to, or null for today
  let error = $state('');

  const glyph = $derived(pending.type === 'event' ? '○' : pending.type === 'note' ? '–' : '•');

  // Lists you can send to (trackers hold squares, not lines).
  let lists = $state([]);
  $effect(() => {
    const sub = liveQuery(() => db.lists.orderBy('order').toArray()).subscribe((v) => (lists = v.filter((l) => l.template !== 'tracker')));
    return () => sub.unsubscribe();
  });

  $effect(() => {
    box?.focus();
  });

  // ── The @ menu ─────────────────────────────────────────────────────────
  let menuWord = $state(null); // what's typed after @ at the cursor, or null when there's no menu
  let menuIndex = $state(0);
  const squash = (s) => s.toLowerCase().replace(/[\s_-]+/g, '');
  const menu = $derived(menuWord === null ? [] : lists.filter((l) => squash(l.name).includes(squash(menuWord))).slice(0, 6));

  function updateMenu() {
    const upToCaret = value.slice(0, box?.selectionStart ?? value.length);
    const m = upToCaret.match(/(?:^|\s)@([^\s@]*)$/);
    menuWord = m ? m[1] : null;
    menuIndex = 0;
  }

  /** Pick a list from the menu: take the "@word" out of the text and remember the list. */
  function pick(list) {
    const caret = box.selectionStart ?? value.length;
    const before = value.slice(0, caret).replace(/(?:^|\s)@[^\s@]*$/, '');
    value = (before + value.slice(caret)).replace(/\s{2,}/g, ' ');
    target = list;
    menuWord = null;
    error = '';
    box.focus();
  }

  function close() {
    app.quickAddOpen = false;
  }

  async function onkeydown(e) {
    if (menu.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); menuIndex = (menuIndex + 1) % menu.length; return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); menuIndex = (menuIndex - 1 + menu.length) % menu.length; return; }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.isComposing)) { e.preventDefault(); pick(menu[menuIndex]); return; }
      if (e.key === 'Escape') { e.preventDefault(); menuWord = null; return; }
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      let text = value.trim();
      let list = target;
      // "Buy stamps @errands" typed in full, without using the menu.
      const m = text.match(/(?:^|\s)@([^\s@]+)/);
      if (m) {
        const found = matchList(lists, m[1]);
        if (!found) { error = `There's no list called “${m[1]}”.`; return; }
        list = found;
        text = text.replace(m[0], ' ').replace(/\s{2,}/g, ' ').trim();
      }
      if (!text) return close();
      const fields = { ...pending, text, where: list ? listWhere(list.id) : dayWhere(app.today) };
      close();
      await act.add(fields, { label: list ? `Added to ${list.name}` : 'Added to today' });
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
        oninput={() => { value = absorbPrefixes(value, pending); error = ''; updateMenu(); }}
        onclick={updateMenu}
        {onkeydown}
        placeholder={target ? `Add to ${target.name}…` : 'Add to today…'}
        autocomplete="off"
        aria-label="Quick add"
      />
      {#if target}
        <span class="chip">→ {target.name} <button onclick={() => { target = null; box.focus(); }} title="Send to today instead">×</button></span>
      {/if}
    </div>

    {#if menu.length}
      <ul class="menu" role="listbox" aria-label="Send to a list">
        {#each menu as l, i (l.id)}
          <li>
            <button class:on={i === menuIndex} role="option" aria-selected={i === menuIndex} onmousedown={(e) => { e.preventDefault(); pick(l); }}>
              <span class="g">{TEMPLATES[l.template].glyph}</span> {l.name}
            </button>
          </li>
        {/each}
      </ul>
    {:else if menuWord !== null && !lists.length}
      <p class="hint">No lists yet. Make one in the Lists tab.</p>
    {/if}

    {#if error}<p class="error">{error}</p>{/if}

    <p class="hint">
      <kbd>-</kbd> note <kbd>o</kbd> event <kbd>*</kbd> priority <kbd>!</kbd> idea <kbd>@</kbd> send to a list ·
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
  .line { display: grid; grid-template-columns: 22px 24px minmax(0, 1fr) auto; align-items: center; column-gap: 4px; }
  .chip { font-family: var(--font-mono); font-size: 0.72rem; color: var(--accent); border: 1px solid var(--accent); border-radius: 999px; padding: 1px 4px 1px 10px; white-space: nowrap; }
  .chip button { background: none; border: none; color: inherit; cursor: pointer; font: inherit; padding: 0 4px; }
  .menu { list-style: none; margin: 0; padding: 4px 0; border-top: 1px solid var(--rule); display: grid; }
  .menu button { width: 100%; text-align: left; background: none; border: none; padding: 5px 8px; border-radius: 6px; cursor: pointer; font-size: 0.95rem; }
  .menu button.on { background: var(--select); }
  .menu .g { font-family: var(--font-mono); color: var(--accent); display: inline-block; width: 18px; }
  .error { margin: 0; color: var(--warn-ink); font-size: 0.85rem; }
  .sig { font-family: var(--font-mono); color: var(--accent); text-align: center; }
  .bullet { font-family: var(--font-mono); background: none; border: none; padding: 0; width: 24px; height: 24px; border-radius: 4px; cursor: pointer; }
  .bullet:hover { background: var(--select); }
  input { font: inherit; font-size: 1.1rem; color: inherit; border: none; outline: none; background: transparent; padding: 6px 0; min-width: 0; }
  .hint { margin: 0; font-family: var(--font-mono); font-size: 0.7rem; color: var(--ink-muted); display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
</style>
