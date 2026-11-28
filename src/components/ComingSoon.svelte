<!-- A placeholder for tabs that are built in later phases. -->
<script>
  let { title, phase, children } = $props();
</script>

<section class="soon">
  <h1 class="hl">{title}</h1>
  <p>{@render children()}</p>
  <p class="phase">Coming in phase {phase}.</p>
</section>

<style>
  .soon { display: grid; gap: 8px; justify-items: start; }
  h1 { font-family: var(--font-head); font-size: 2.4rem; font-weight: 600; margin: 0; line-height: 1.2; }
  p { margin: 0; max-width: 60ch; color: var(--ink-soft); }
  .phase { font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); }
</style>
