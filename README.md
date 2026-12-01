# Bujo

A personal digital bullet journal, following the Ryder Carroll method. It runs
in your browser and keeps everything on your own computer: there are no
accounts and no server.

## What works now

- **Today's log** opens first. Type a line and press Enter to start the next one.
  The day page sorts itself into sections: **From the calendar** (calendar
  lines and any events added to the day), **Today's log** (tasks), and
  **Notes** (notes, and anything marked `!` as an idea). Type `o ` or `- `
  in the log and the line goes to its own section; the Notes section has
  its own add line too. Drag events up and down in "From the calendar" to
  put them in the order you like; that order is saved for that day only.
- **Bullets:** start a line with `-` for a note or `o` for an event. A line
  with no prefix (or `.`) is a task. Add `*` for priority or `!` for an idea.
  These prefixes can be combined, e.g. `* o Dinner`.
- **Task states:** open `•`, done `×`, migrated `>`, scheduled `<`, and
  cancelled (struck through).
- **Quick-add from anywhere:** press `/` or `Cmd+K` (`Ctrl+K` on Windows),
  type, then press Enter.
- **Keyboard moves:** `j`/`k` to move between entries, `x` done, `c` cancel,
  `>` migrate, `<` schedule, `Enter` edit, `Delete` delete. Press `?` for the
  full list.
- **Undo:** an undo button appears after changes, or press `Cmd+Z` / `Ctrl+Z`.
- **Still open from earlier:** every open task from past days is listed under
  today. Nothing moves until you choose to migrate it.
- **The date rolls over at midnight**, with no refresh needed.
- **The browser tab title** shows how many of today's tasks are still open.
- **Two tabs** stay in sync and don't overwrite each other's changes.
- **Auto-save**, plus **backup export/import** (the "backup" button), and a
  reminder when your last backup is a week old.
- **Week view** (press `w`, or the week button): Monday to Sunday as an
  open spread. Type into any day, click a day's name to open it, and use
  `[` `]` to change week. The eighth box is a mini month calendar: click a
  date in another week to show that week (or a date in this week to open
  it), click a week number to show that week, and drag an
  entry onto any date to move it there. Dots mark days with entries.
- **Unscheduled column** (right of the Week view): tasks that don't belong
  to a day yet. Type them in, drag them onto a day when you're ready, or
  drag a day's task back. It's one list shared by every week.
- **Drag and drop:** drag any entry to another day, or up and down to
  reorder. Dragging an open task off a past day works like migrating: the
  original stays marked `>` (or `<` if it lands on a future day) and a copy
  appears where you drop it. Everything else simply moves.
- **Search** (press `f`): search every entry, ignoring case and accents.
  Filters show open tasks, events, notes, priorities or ideas. A migrated
  task shows up once, as its latest copy. Press Enter to jump to it.

- **Month view** (the Month tab): the calendar page, one line per date, on
  the left; the month's task list on the right. Calendar lines start as
  events. Whatever you write on a date also appears in that day's log under
  "From the calendar" (entries added on a day page stay on that day). Click
  a date to open the day; hover a date and click `+` to add another line.
  `>` on a month task migrates it to next month. Drag tasks onto dates.
- **Year view** (the Year tab): all 12 months at a glance, listing the dates
  on each calendar page; click a month to open it. Beside it, the **future
  log** shows the coming months. Type `12 Sam's birthday` to put something
  on the 12th, or anything without a date to add it to that month's tasks.
  They're the same entries the Month view shows, so when a month starts,
  they're already there.

- **Multi-day events:** a calendar line can run over several days. Select
  it and press `r` (or click "until…", or double-click it) and pick the end
  date. In the future log, type a range: `3-7 Lisbon trip`, or `28-2 Ski
  week` to run into the next month. It's one entry: it shows on each day it
  covers ("day 3 of 5" in the day log, "↳" on the month page), and moving
  it keeps its length.

- **Repeating events:** a calendar line can repeat every week, month or
  year. End it with a repeat word (`12 Mum's birthday yearly`, `1 Rent due
  monthly`, `Yoga 6pm weekly`), or double-click it / press `r` and pick from
  "repeats". It's one entry shown on each matching date, so editing it
  changes every occurrence. Deleting one asks: just this one, stop from this
  date on (the earlier ones stay), or delete every one. Only events and notes repeat, not
  tasks. A date like the 31st falls on the last day of shorter months. The
  year grid and future log show yearly repeats every year, but weekly and
  monthly ones only in the month they start, to keep those pages calm.
  Anything that repeats every year (birthdays, anniversaries, holidays) is
  shown in blue everywhere. For holidays whose date moves (Easter,
  Thanksgiving), mark the entry as a special day: select it and press `h`,
  or tick "blue" when editing a calendar line. The color is `--ink-special`
  in `src/styles.css`.

- **Priority stands out:** anything marked `*` (type `* ` at the start, or
  select it and press `*`) gets a pale yellow highlighter stroke in every
  view: day, week, month, year grid and future log.

- **Choosing what's in the year grid:** the Year view's 12-month grid shows
  only the calendar lines you pick. In the Month view, hover a line and click
  `year` (or select it and press `y`, or tick "year grid" while editing).
  Everything still appears in the future log beside it.

- **Monthly migration:** click "migrate month…" in the Month view (or
  "migrate…" next to "Still open from earlier" in the Day view). It goes
  through every open task from before today, oldest first, one at a time:
  `m` migrate to this month's tasks, `t` migrate to today, `s` schedule for
  a later date or month, `d` drop (cancelled: struck through, still visible
  where it was), `k` keep open for next time, `←` back (undoes the last
  choice), `Esc` pause. It never runs by itself; during the first week of a
  month the Month view shows a gentle note until you've done a session.
- **Priority highlight** is pale yellow (`--highlighter-priority` in
  `src/styles.css`).



- **Meals** (the Meals tab): the week's meals, Monday to Sunday across and
  breakfast / lunch / dinner / snacks down. Click a square and type; Enter
  adds another line in the same square. Double-click a meal to change it
  (clear it to remove it), hover for ×, drag meals between squares.
  "copy last week" fills an empty week from the one before. Each day's
  meals also show in a quiet line under the date on its Day page.
- **Lists** (the Lists tab) and **Trackers** (the Trackers tab): each tab
  opens on an **overview** of cards. List cards show the latest few lines
  and how many tasks are open; tracker cards show this month's squares for
  each row with its total (‹ › change month; the overview and each tracker stay on the same month). Click a card (or a name in the sidebar) to open it.
  - **Brain dump:** a freeform page with no dates. Select any line and press
    `<` to send it to a day or month: it becomes a task, a copy lands there,
    and the original stays in the brain dump marked `<`.
  - **Checklist:** for ticking things off (☐ / ☑), with "hide done".
  - **Progress tracker:** your habits (or anything you're counting) down the
    side, the days of one month across the top; click a square to fill it.
    Rows carry over month to month; ‹ › change month.
  **Subheads:** in a brain dump or checklist, start a line with `# ` to
  make it a heading (or select a line and press `#`; `.` turns it back
  into an item). Drag headings like any line to rearrange sections.
  Click a title to rename; drag names in the sidebar to reorder; drop an
  entry from anywhere onto a list's name to move it there. Deleting asks
  first and can be undone.
- **Ideas** (in the Lists tab, under Overview): every line marked `!`
  anywhere in the journal, newest first and grouped by month. Click the
  grey note on the right to go to where it was written. Select one and press
  `!` to take it off the list (it stays where it was, without the mark).
- **Quick-add to a list:** type `@` and part of a list's name in quick-add
  (`/` or `Cmd+K`), pick it from the menu, or type it in full:
  `Buy stamps @errands`.

## Where your journal is stored

Your entries are saved in your browser's built-in database (IndexedDB) for
the site's address. This means:

- Use the same browser and the same address each time. Another browser, or a
  private window, won't see your entries.
- Clearing "site data" or "cookies and site data" for this site in your
  browser erases the journal. **Export a backup regularly.** The app reminds
  you once a week.
- Importing a backup merges it in and never deletes anything. If the same
  entry is in both, the copy changed most recently is kept.

## Putting it online with GitHub Pages (one-time setup)

1. On GitHub, open the repo, then **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Every time the `main` branch changes, the app is rebuilt and published at
   `https://eleanor-netizen.github.io/bujo/`. You can follow each run in the
   **Actions** tab.

## Running it on your own computer (optional)

You need [Node.js](https://nodejs.org) installed. Then, in this folder:

```bash
npm install
```

```bash
npm run dev
```

and open the address it prints. Note that entries you add there are kept
separately from the GitHub Pages copy, because the address is different.

## How the code is organised

```
src/
  main.js              starts the app, loads fonts and styles
  styles.css           colors, fonts and the dot-grid paper (change the look here)
  App.svelte           tab bar, global shortcuts, tab title
  lib/
    db.js              the database: what an entry looks like, saving, migrating
    actions.js         everything you can do to an entry (done, migrate, drag, delete…)
    selection.svelte.js  which entry is selected + the keys that act on it
    queries.js         database lookups shared by several screens
    places.js          describing where an entry lives ("Thu 3 Dec", "December 2026")
    spans.js           multi-day and repeating calendar entries: which days they land on
    dropzone.js        makes a whole area accept dropped entries
    search.js          search matching, filters and highlighting
    parse.js           the - o * ! prefixes and the bullet symbols
    dates.js           date helpers ("today", next day, labels)
    app.svelte.js      shared state: current tab, today, midnight rollover
    undo.svelte.js     the undo history
    toast.svelte.js    the small message at the bottom of the screen
    backup.js          export / import / weekly reminder
    lists.js           creating, renaming, deleting lists; tracker rows and squares
  components/
    DayView.svelte     the daily log
    WeekView.svelte    the 7-day spread
    MiniCalendar.svelte  the month calendar in the week's eighth box
    MonthView.svelte   the calendar page + monthly task list
    YearView.svelte    the 12-month grid
    FutureLog.svelte   upcoming months, beside the year grid
    PageHeader.svelte  the title row with ‹ today › and day/week
    DropList.svelte    a list of entries you can drag into
    Search.svelte      the search pop-up (f)
    Migration.svelte   the monthly migration session
    MealsView.svelte   the Meals tab grid
    MealCell.svelte    one square of the meal grid
    ListsView.svelte   the Lists and Trackers tabs: sidebar + the open one
    ListOverview.svelte  the overview cards
    IdeasPage.svelte   every line marked ! in one place
    ListPage.svelte    a brain dump or checklist
    TrackerPage.svelte a progress tracker grid
    EntryRow.svelte    one line in a log
    NewEntry.svelte    the line you type new entries into
    QuickAdd.svelte    the / or Cmd+K pop-up
    Help.svelte        the shortcut list (?)
    BackupMenu.svelte, BackupReminder.svelte, Toast.svelte, ComingSoon.svelte
```

Built with [Svelte](https://svelte.dev), [Vite](https://vite.dev) and
[Dexie](https://dexie.org). The fonts (Shantell Sans, Caveat and JetBrains
Mono) are bundled with the app, so no requests go to Google Fonts.
