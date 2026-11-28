<!-- A gentle note when it's been a week or more since your last backup. -->
<script>
  import { app } from '../lib/app.svelte.js';
  import { backupIsDue, exportBackup, snoozeBackupReminder } from '../lib/backup.js';
  import { showToast } from '../lib/toast.svelte.js';

  let due = $state(false);

  // Check when the app opens and again each new day.
  $effect(() => {
    app.today;
    backupIsDue().then((v) => (due = v));
  });

  async function exportNow() {
    const n = await exportBackup();
    due = false;
    showToast(`Backup saved (${n} entries)`);
  }

  async function notNow() {
    await snoozeBackupReminder();
    due = false;
  }
</script>

{#if due}
  <div class="reminder" role="status">
    <span>It's been a week since your last backup. A copy on your computer keeps your journal safe.</span>
    <button class="btn primary" onclick={exportNow}>export now</button>
    <button class="btn" onclick={notNow}>not now</button>
  </div>
{/if}

<style>
  .reminder {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    background: var(--surface);
    border: 1px solid var(--rule);
    border-radius: 8px;
    padding: 8px 12px;
    font-size: 0.9rem;
  }
  .reminder span { flex: 1; min-width: 16rem; }
</style>
