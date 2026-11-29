<!--
  The future log: the months that haven't started yet.

  Type into a month to add to it:
    "12 Sam's birthday"  → goes on the 12th of that month's calendar
                           (a dated line starts as an event ○)
    "3-7 Lisbon trip"    → a multi-day event, the 3rd to the 7th
                           ("28-2 Ski week" runs into the next month)
    "Book summer trip"   → goes on that month's task list

  These are the very same entries the Month view shows, so when a month
  begins, everything you put here is already waiting in its Month view.
-->
<script>
  import { liveQuery } from 'dexie';
  import { calWhere, monthWhere, dateOfWhere } from '../lib/db.js';
  import { addMonths, monthLabel, monthGrid, shortLabel, rangeLabel } from '../lib/dates.js';
  import { spanLabel, startsOn, showsInOverview } from '../lib/spans.js';
  import { app, openMonth } from '../lib/app.svelte.js';
  import { entriesBetween, calendarBetween } from '../lib/queries.js';
  import { parsePrefixes } from '../lib/parse.js';
  import * as act from '../lib/actions.js';
  import { dropZone } from '../lib/dropzone.js';
  import DropList from './DropList.svelte';
  import NewEntry from './NewEntry.svelte';

  let { selection } = $props();

  let count = $state(6); // how many months ahead to show
  const thisMonth = $derived(app.today.slice(0, 7));
  const months = $derived(Array.from({ length: count }, (_, i) => addMonths(thisMonth, i + 1)));

  let dated = $state([]);
  let undated = $state([]);

  $effect(() => {
    const [first, last] = [months[0], months.at(-1)];
    const a = liveQuery(() => calendarBetween(`${first}-01`, `${last}-31`)).subscribe((v) => (dated = v));
    const b = liveQuery(() => entriesBetween(monthWhere(first), monthWhere(last))).subscribe((v) => (undated = v));
    return () => { a.unsubscribe(); b.unsubscribe(); };
  });

  // Each month's dates, so we can find what lands in it (including birthdays
  // and other repeats set up in earlier months).
  const datesOf = (m) => monthGrid(m).flat().filter((d) => d.startsWith(m));
  const firstIn = (e, m) => datesOf(m).find((d) => startsOn(e, d)) ?? null;

  const byMonth = $derived(Object.fromEntries(months.map((m) => [m, {
    dated: dated
      .filter((e) => showsInOverview(e, m) && firstIn(e, m))
      .sort((a, b) => firstIn(a, m).localeCompare(firstIn(b, m)) || a.order - b.order),
    undated: undated.filter((e) => e.where === monthWhere(m)),
  }])));

  /** The rows of every month, in on-screen order (the Year view uses this for j/k). */
  export function rows() {
    return months.flatMap((m) => [...byMonth[m].dated, ...byMonth[m].undated]);
  }

  /** Spot a day number at the start ("12 Dentist", "3rd: Sam") and put it on the calendar. */
  function addTo(ym) {
    const daysInMonth = monthGrid(ym).flat().filter((d) => d.startsWith(ym)).length;
    const pad = (n) => String(n).padStart(2, '0');
    return async (fields) => {
      // "12 …", "3rd: …", or a range "3-7 …" / "28–2 …"
      const m = fields.text.match(/^(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?(?:st|nd|rd|th)?[.:,]?\s+(.+)$/i);
      const day = m ? Number(m[1]) : 0;
      if (day < 1 || day > daysInMonth) return act.add(fields);

      const rest = parsePrefixes(m[3]);
      const date = `${ym}-${pad(day)}`;
      let endDate = null;
      if (m[2]) {
        const endDay = Number(m[2]);
        // An end day lower than the start means it runs into the next month.
        const endMonth = endDay > day ? ym : addMonths(ym, 1);
        endDate = `${endMonth}-${pad(endDay)}`;
      }
      const id = await act.add({
        type: rest.type ?? (fields.type === 'task' ? 'event' : fields.type),
        text: rest.text,
        priority: fields.priority || rest.priority,
        idea: fields.idea || rest.idea,
        where: calWhere(date),
        endDate,
      }, { label: `Added to the calendar · ${endDate ? rangeLabel(date, endDate) : shortLabel(date)}` });
      return id;
    };
  }

  const dayNote = (e, m) => {
    const d = firstIn(e, m) ?? dateOfWhere(e.where);
    // Just the date: whether it repeats is shown on the Month page, not here (it's clutter in a log).
    return spanLabel(e, d) ?? shortLabel(d);
  };
</script>

<div class="future">
  <h2 class="title hl">Future log</h2>
  {#each months as m (m)}
    <!-- Drop anywhere on a month to add it to that month's task list. -->
    <div class="m" use:dropZone={() => ({ where: monthWhere(m), siblings: byMonth[m].undated })}>
      <button class="name" onclick={() => openMonth(m)} title="Open {monthLabel(m)}">{monthLabel(m)}</button>
      {#if byMonth[m].dated.length}
        <DropList entries={byMonth[m].dated} selection={selection} noteFor={(e) => dayNote(e, m)} onDateFor={(e) => firstIn(e, m)} highlightPriority={true} />
      {/if}
      {#if byMonth[m].undated.length}
        <DropList entries={byMonth[m].undated} where={monthWhere(m)} selection={selection} highlightPriority={true} />
      {/if}
      <NewEntry where={monthWhere(m)} placeholder="add… or “12 Dentist”, “3-7 Trip”" onadd={addTo(m)} />
    </div>
  {/each}
  <button class="btn more" onclick={() => (count += 6)}>show 6 more months</button>
</div>

<style>
  .future { display: grid; gap: 14px; align-content: start; }
  .title { font-family: var(--font-head); font-weight: 600; font-size: 1.7rem; margin: 0; justify-self: start; line-height: 1.2; }
  .m { display: grid; gap: 2px; border-radius: 6px; }
  .m:global(.drop-over) { box-shadow: 0 0 0 1.5px var(--accent); }
  .name {
    justify-self: start;
    background: none;
    border: none;
    padding: 0;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    text-transform: lowercase;
    color: var(--accent);
    cursor: pointer;
    border-bottom: 1px solid var(--rule);
  }
  .name:hover { border-bottom-color: var(--accent); }
  .more { justify-self: start; }
</style>
