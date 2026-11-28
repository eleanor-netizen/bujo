# Bujo

A personal digital bullet journal, following the Ryder Carroll method. It runs
in your browser and keeps everything on your own computer: there are no
accounts and no server.

## What works now (v1)

- **Today's log** opens first. Type a line and press Enter to start the next one.
- **Bullets:** start a line with `-` for a note or `o` for an event. A line
  with no prefix is a task. Add `*` for priority or `!` for an idea.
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

The Year, Month and Lists tabs are placeholders for later phases.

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
    actions.js         everything you can do to an entry (done, migrate, delete…)
    parse.js           the - o * ! prefixes and the bullet symbols
    dates.js           date helpers ("today", next day, labels)
    app.svelte.js      shared state: current tab, today, midnight rollover
    undo.svelte.js     the undo history
    toast.svelte.js    the small message at the bottom of the screen
    backup.js          export / import / weekly reminder
  components/
    DayView.svelte     the daily log and its keyboard shortcuts
    EntryRow.svelte    one line in a log
    NewEntry.svelte    the line you type new entries into
    QuickAdd.svelte    the / or Cmd+K pop-up
    Help.svelte        the shortcut list (?)
    BackupMenu.svelte, BackupReminder.svelte, Toast.svelte, ComingSoon.svelte
```

Built with [Svelte](https://svelte.dev), [Vite](https://vite.dev) and
[Dexie](https://dexie.org). The fonts (Shantell Sans, Caveat and JetBrains
Mono) are bundled with the app, so no requests go to Google Fonts.
