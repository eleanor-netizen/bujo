// The small message that appears at the bottom of the screen
// ("Added to today", "Deleted · Undo"). One at a time; it fades after a few seconds.

export const toast = $state({ message: '', undo: false, visible: false });

let timer;

export function showToast(message, { undo = false } = {}) {
  toast.message = message;
  toast.undo = undo;
  toast.visible = true;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.visible = false), undo ? 6000 : 3000);
}

export function hideToast() {
  toast.visible = false;
}
