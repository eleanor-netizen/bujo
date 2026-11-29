<!--
  The Meals tab: the week's meals, Monday to Sunday across, breakfast /
  lunch / dinner / snacks down. Click a square and type; Enter adds another
  line.

  [ and ] change week, t jumps back to this week. "copy last week" fills an
  empty week from the one before (one undo takes it all back).
  Each day's meals also show on its Day page.
-->
<script>
  import { liveQuery } from 'dexie';
  import { db, MEAL_SLOTS, mealWhere } from '../lib/db.js';
  import { addDays, weekDays, weekRangeLabel, weekNumber, longParts } from '../lib/dates.js';
  import { app, isTyping, overlayOpen, openDay } from '../lib/app.svelte.js';
  import * as act from '../lib/actions.js';
  import PageHeader from './PageHeader.svelte';
  import MealCell from './MealCell.svelte';

  const SLOT_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' };

  const days = $derived(weekDays(app.mealsDate));
  const isThisWeek = $derived(days.includes(app.today));

  // This week's meals and last week's (for "copy last week").
  let meals = $state([]);
  let lastWeek = $state([]);
  $effect(() => {
    const [first, last] = [days[0], days[6]];
    const [pFirst, pLast] = [addDays(first, -7), addDays(last, -7)];
    // "meal:<date>:" … "meal:<date>:~" covers every slot of those dates.
    const range = (a, b) => db.entries.where('where').between(`meal:${a}:`, `meal:${b}:~`).sortBy('order');
    const s1 = liveQuery(() => range(first, last)).subscribe((v) => (meals = v));
    const s2 = liveQuery(() => range(pFirst, pLast)).subscribe((v) => (lastWeek = v));
    return () => { s1.unsubscribe(); s2.unsubscribe(); };
  });

  const cell = (d, slot) => meals.filter((m) => m.where === mealWhere(d, slot));

  const go = (n) => (app.mealsDate = addDays(app.mealsDate, 7 * n));
  const goThisWeek = () => (app.mealsDate = app.today);

  function onkeydown(e) {
    if (app.tab !== 'meals' || overlayOpen()) return;
    if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '[') go(-1);
    else if (e.key === ']') go(1);
    else if (e.key === 't') goThisWeek();
  }

  const head = (d) => {
    const p = longParts(d);
    return { num: p.day, name: p.weekday.slice(0, 3).toLowerCase() };
  };
</script>

<svelte:window {onkeydown} />

<section class="meals">
  <PageHeader unit="week" onprev={() => go(-1)} ontoday={goThisWeek} onnext={() => go(1)} isCurrent={isThisWeek} showToggle={false} todayLabel="this week">
    <span class="hl">Meals</span>
    <span class="wk">{weekRangeLabel(app.mealsDate)} · week {weekNumber(app.mealsDate)}</span>
    {#snippet extra()}
      {#if !meals.length && lastWeek.length}
        <button class="btn" onclick={() => act.copyMealsFromLastWeek(lastWeek)} title="Fill this week with last week's meals, to edit from">copy last week</button>
      {/if}
    {/snippet}
  </PageHeader>

  <div class="grid">
    <span></span>
    {#each days as d (d)}
      {@const h = head(d)}
      <button class="day" class:today={d === app.today} onclick={() => openDay(d)} title="Open this day">
        <span class="num" class:hl={d === app.today}>{h.num}</span> {h.name}
      </button>
    {/each}

    {#each MEAL_SLOTS as slot (slot)}
      <span class="slot">{SLOT_LABELS[slot]}</span>
      {#each days as d (d)}
        <MealCell where={mealWhere(d, slot)} meals={cell(d, slot)} isToday={d === app.today} />
      {/each}
    {/each}
  </div>
</section>

<style>
  .meals { display: grid; gap: var(--line); }
  .wk { font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); margin-left: 14px; font-weight: 400; }
  .grid { display: grid; grid-template-columns: 92px repeat(7, minmax(0, 1fr)); gap: 8px; align-items: stretch; }
  .day {
    background: none;
    border: none;
    padding: 0 2px;
    text-align: left;
    cursor: pointer;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    color: var(--ink-muted);
  }
  .day:hover { color: var(--accent); }
  .day .num { font-family: var(--font-head); font-size: 1.45rem; font-weight: 600; color: var(--ink); }
  .day.today .num { color: var(--accent); }
  .slot { font-family: var(--font-head); font-size: 1.2rem; font-weight: 600; padding-top: 6px; }
</style>
