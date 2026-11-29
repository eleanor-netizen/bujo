// Backups: export everything to a JSON file, and import one back.
//
// IMPORT NEVER DELETES ANYTHING. It merges: entries that aren't in your
// journal are added, and for entries that exist in both, whichever copy was
// changed most recently wins. So importing an old backup by mistake can't
// erase newer work.

import { db, getSetting, setSetting } from './db.js';
import { toKey } from './dates.js';

const FORMAT = 'bujo-backup';
const FORMAT_VERSION = 1;
export const REMIND_AFTER_DAYS = 7;

export async function exportBackup() {
  const data = {
    format: FORMAT,
    version: FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    entries: await db.entries.toArray(),
    lists: await db.lists.toArray(),
    marks: await db.marks.toArray(),
    settings: (await db.settings.toArray()).filter((s) => !['lastExportAt', 'backupSnoozedUntil'].includes(s.key)),
  };

  // Hand the file to the browser as a download.
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bujo-backup-${toKey(new Date())}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  await setSetting('lastExportAt', Date.now());
  return data.entries.length;
}

/** Merge a backup file into the journal. Returns { added, updated, skipped }. */
export async function importBackup(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("That file isn't valid JSON, so it can't be a journal backup.");
  }
  if (data?.format !== FORMAT || !Array.isArray(data.entries)) {
    throw new Error("That file doesn't look like a backup from this journal.");
  }

  const result = { added: 0, updated: 0, skipped: 0 };
  await db.transaction('rw', db.entries, db.lists, db.marks, db.settings, async () => {
    for (const incoming of data.entries) {
      if (!incoming?.id || typeof incoming.text !== 'string' || typeof incoming.where !== 'string') {
        result.skipped++;
        continue;
      }
      const existing = await db.entries.get(incoming.id);
      if (!existing) {
        await db.entries.add(incoming);
        result.added++;
      } else if ((incoming.updatedAt || 0) > (existing.updatedAt || 0)) {
        await db.entries.put(incoming);
        result.updated++;
      }
    }
    for (const list of data.lists || []) {
      if (!list?.id) continue;
      const existing = await db.lists.get(list.id);
      if (!existing) await db.lists.add(list);
      else if ((list.updatedAt || 0) > (existing.updatedAt || 0)) await db.lists.put(list);
    }
    for (const mark of data.marks || []) {
      if (mark?.id && !(await db.marks.get(mark.id))) await db.marks.add(mark);
    }
    for (const s of data.settings || []) {
      if (s?.key && !(await db.settings.get(s.key))) await db.settings.add(s);
    }
  });
  return result;
}

/** True if it's been a week or more since the last export (and there's something to lose). */
export async function backupIsDue() {
  const count = await db.entries.count();
  if (count === 0) return false;
  if (Date.now() < ((await getSetting('backupSnoozedUntil')) || 0)) return false;
  const last = await getSetting('lastExportAt');
  const since = last ?? (await getSetting('firstUsedAt')) ?? Date.now();
  return Date.now() - since >= REMIND_AFTER_DAYS * 24 * 60 * 60 * 1000;
}

/** "Not now": hide the reminder for a day. */
export function snoozeBackupReminder() {
  return setSetting('backupSnoozedUntil', Date.now() + 24 * 60 * 60 * 1000);
}
