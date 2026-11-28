<!--
  The "backup" button in the top bar: export everything to a file, or
  import a backup file (which merges, and never deletes anything).
-->
<script>
  import { exportBackup, importBackup } from '../lib/backup.js';
  import { getSetting } from '../lib/db.js';
  import { showToast } from '../lib/toast.svelte.js';

  let open = $state(false);
  let lastExport = $state(null);
  let fileInput = $state();

  async function toggle() {
    open = !open;
    if (open) lastExport = await getSetting('lastExportAt');
  }

  async function doExport() {
    const n = await exportBackup();
    lastExport = Date.now();
    showToast(`Backup saved (${n} entries)`);
    open = false;
  }

  async function doImport(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const r = await importBackup(file);
      const parts = [`${r.added} added`, `${r.updated} updated`];
      if (r.skipped) parts.push(`${r.skipped} skipped`);
      showToast(`Backup imported: ${parts.join(', ')}`);
    } catch (err) {
      showToast(err.message);
    }
    open = false;
  }

  const when = (ms) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
</script>

<div class="wrap">
  <button class="btn" aria-expanded={open} onclick={toggle}>backup</button>
  {#if open}
    <div class="menu">
      <p class="status">{lastExport ? `Last backup: ${when(lastExport)}` : 'No backup yet'}</p>
      <button class="btn primary" onclick={doExport}>export to a file</button>
      <button class="btn" onclick={() => fileInput.click()}>import a backup…</button>
      <p class="note">Importing adds anything missing and keeps the newest version of each entry. It never deletes.</p>
    </div>
  {/if}
  <input type="file" accept="application/json,.json" bind:this={fileInput} onchange={doImport} hidden />
</div>

<style>
  .wrap { position: relative; }
  .menu {
    position: absolute;
    right: 0;
    top: calc(100% + 6px);
    width: 260px;
    background: var(--surface);
    border: 1px solid var(--rule);
    border-radius: 8px;
    box-shadow: 0 8px 24px rgba(31, 42, 68, 0.12);
    padding: 12px;
    display: grid;
    gap: 8px;
    z-index: 15;
  }
  .status { margin: 0; font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink); }
  .note { margin: 0; font-size: 0.8rem; line-height: 1.35; color: var(--ink-muted); }
</style>
