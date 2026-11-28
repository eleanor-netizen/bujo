<!-- The small message at the bottom of the screen, with an Undo button when it makes sense. -->
<script>
  import { toast, hideToast } from '../lib/toast.svelte.js';
  import { undo } from '../lib/undo.svelte.js';
</script>

<div class="toast" class:visible={toast.visible} role="status" aria-live="polite">
  <span>{toast.message}</span>
  {#if toast.undo}
    <button class="btn primary" onclick={() => { hideToast(); undo(); }}>undo</button>
  {/if}
</div>

<style>
  .toast {
    position: fixed;
    left: 50%;
    bottom: 24px;
    transform: translate(-50%, 12px);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s, transform 0.15s;
    display: flex;
    gap: 14px;
    align-items: center;
    background: var(--ink);
    color: var(--paper);
    padding: 8px 10px 8px 16px;
    border-radius: 8px;
    font-size: 0.95rem;
    box-shadow: 0 8px 24px rgba(31, 42, 68, 0.2);
    z-index: 30;
  }
  .toast.visible { opacity: 1; transform: translate(-50%, 0); pointer-events: auto; }
  .toast .btn { background: transparent; color: #A9C1F5; border-color: #A9C1F5; }
</style>
