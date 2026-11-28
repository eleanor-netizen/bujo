<!--
  The heading row shared by the Day and Week views: a big highlighted
  title on the left; ‹ today › arrows and the day / week switch on the right.
-->
<script>
  import { app } from '../lib/app.svelte.js';

  let { onprev, ontoday, onnext, isCurrent, unit, children, showToggle = true, todayLabel = 'today', extra } = $props();
</script>

<header class="head">
  <h1 class="title">{@render children()}</h1>
  <nav class="nav" aria-label="Choose {unit}">
    <button class="btn" onclick={onprev} title="Previous {unit} ([)">‹</button>
    <button class="btn" class:primary={!isCurrent} onclick={ontoday} title="Jump to {todayLabel} (t)">{todayLabel}</button>
    <button class="btn" onclick={onnext} title="Next {unit} (])">›</button>
    {#if extra}{@render extra()}{/if}
    {#if showToggle}
    <span class="toggle">
      <button class="btn" class:primary={app.dayMode === 'day'} aria-pressed={app.dayMode === 'day'} onclick={() => (app.dayMode = 'day')} title="Day (d)">day</button>
      <button class="btn" class:primary={app.dayMode === 'week'} aria-pressed={app.dayMode === 'week'} onclick={() => (app.dayMode = 'week')} title="Week (w)">week</button>
    </span>
    {/if}
  </nav>
</header>

<style>
  .head { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
  .title { margin: 0; font-family: var(--font-head); font-weight: 600; font-size: 2.4rem; line-height: 1.1; }
  .nav { display: flex; gap: 6px; align-items: center; }
  .toggle { display: flex; gap: 4px; margin-left: 10px; }
</style>
