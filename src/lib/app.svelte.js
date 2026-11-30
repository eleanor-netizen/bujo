// App-wide state shared between screens: which tab is showing, what "today"
// is, which day the Day view is looking at, and which pop-ups are open.

import { todayKey, msUntilMidnight } from './dates.js';

export const app = $state({
  tab: 'day', // 'year' | 'month' | 'day' | 'meals' | 'lists' | 'trackers'
  dayMode: 'day', // inside the Week / Day tab: 'day' or 'week'
  today: todayKey(),
  viewDate: todayKey(), // the day shown in the Day view (the Week view shows the week around it)
  viewMonth: todayKey().slice(0, 7), // the month shown in the Month view, "YYYY-MM"
  viewYear: Number(todayKey().slice(0, 4)), // the year shown in the Year view
  focusId: null, // an entry to select once it's on screen (used by search)
  listId: null, // the list open in the Lists tab (null = the overview)
  trackerId: null, // the tracker open in the Trackers tab (null = the overview)
  mealsDate: todayKey(), // the Meals tab shows the week around this date
  trackerMonth: todayKey().slice(0, 7), // the month shown in the Trackers tab (overview and each tracker)
  quickAddOpen: false,
  helpOpen: false,
  searchOpen: false,
  migrationOpen: false, // the monthly migration session
});

/** Open a month in the Month view. */
export function openMonth(ym) {
  app.viewMonth = ym;
  app.tab = 'month';
}

/** Open a list (or the overview, with null) in the Lists tab. */
export function openList(listId) {
  app.listId = listId;
  app.tab = 'lists';
}

/** Open a tracker (or the overview, with null) in the Trackers tab. */
export function openTracker(trackerId) {
  app.trackerId = trackerId;
  app.tab = 'trackers';
}

/** Open the Meals tab on the week around a date. */
export function openMeals(dateKey) {
  app.mealsDate = dateKey;
  app.tab = 'meals';
}

/** Open a day in the Day view. */
export function openDay(dateKey) {
  app.viewDate = dateKey;
  app.tab = 'day';
  app.dayMode = 'day';
}

/** Go to wherever an entry lives and select it there (used by search and the Ideas page). */
export function openEntry(entry) {
  const w = entry.where;
  const date = w.slice(w.indexOf(':') + 1, w.indexOf(':') + 11);
  if (w.startsWith('day:') || w.startsWith('cal:')) openDay(date);
  else if (w.startsWith('list:')) openList(w.slice(5));
  else if (w.startsWith('meal:')) return openMeals(w.slice(5, 15));
  else if (w.startsWith('month:')) openMonth(w.slice(6, 13));
  else if (w === 'backlog') { app.tab = 'day'; app.dayMode = 'week'; }
  else return;
  app.focusId = entry.id;
}

/** True while any pop-up is open, so page shortcuts stay out of the way. */
export const overlayOpen = () => app.quickAddOpen || app.helpOpen || app.searchOpen || app.migrationOpen;

/**
 * Keep `app.today` correct without a page refresh.
 *
 * A timer fires just after midnight. Laptops that sleep can make timers
 * late, so we also re-check whenever the tab becomes visible or focused.
 * If you were looking at "today" when the date changed, the view follows
 * along to the new today; if you were looking at some other day, it stays put.
 */
export function startDayWatcher() {
  let timer;
  const check = () => {
    const now = todayKey();
    if (now !== app.today) {
      // Views that were showing "now" follow along; views showing another date stay put.
      if (app.viewDate === app.today) app.viewDate = now;
      if (app.mealsDate === app.today) app.mealsDate = now;
      if (app.trackerMonth === app.today.slice(0, 7)) app.trackerMonth = now.slice(0, 7);
      if (app.viewMonth === app.today.slice(0, 7)) app.viewMonth = now.slice(0, 7);
      if (app.viewYear === Number(app.today.slice(0, 4))) app.viewYear = Number(now.slice(0, 4));
      app.today = now;
    }
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      check();
      schedule();
    }, msUntilMidnight() + 1000);
  };
  schedule();
  const onWake = () => {
    check();
    schedule();
  };
  document.addEventListener('visibilitychange', onWake);
  window.addEventListener('focus', onWake);
}

/** True when the keyboard is in a text box, so single-key shortcuts must stay out of the way. */
export function isTyping(event) {
  const el = event.target;
  return el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}
