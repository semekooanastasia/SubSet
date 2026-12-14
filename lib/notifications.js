import { fromISO, reminderTime } from './domain/dates.js';
import { alertsFor } from './domain/alerts.js';

const timers = [];
const MAX_TIMEOUT = 2147483647;

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function permissionGranted() {
  return notificationsSupported() && Notification.permission === 'granted';
}

// Sistēmas līmenī aizliegts: slēdzis lietotnē te vairs nepalīdz.
export function notificationsBlocked() {
  return notificationsSupported() && Notification.permission === 'denied';
}

export async function requestPermission() {
  if (!notificationsSupported()) return false;
  const result = await Notification.requestPermission();
  return result === 'granted';
}

function show(title, body) {
  if (!permissionGranted()) return;
  try {
    new Notification(title, { body, tag: title + body });
  } catch {
    /* paziņojumu nevar parādīt */
  }
}

export function clearScheduled() {
  while (timers.length) clearTimeout(timers.pop());
}

// Lokālie paziņojumi: precīzi N x 24 stundas pirms maksājuma datuma. Teksts nāk
// no tā paša avota, ko redz paziņojumu ekrāns, lai abi nerunātu dažādi.
export function scheduleNotifications(subscriptions, settings, notified, onNotified) {
  clearScheduled();
  if (!permissionGranted() || !settings.notificationsEnabled) return;

  const reminderDays = Number(settings.reminderDays || 2);
  const now = Date.now();

  alertsFor(subscriptions).forEach((alert) => {
    if (notified[alert.id]) return;

    const fireTime = reminderTime(alert.dueISO, reminderDays).getTime();
    const dueTime = fromISO(alert.dueISO).getTime();

    if (fireTime <= now) {
      // Atgādinājums, kura brīdis jau ir pagājis (lietotne nebija atvērta).
      if (dueTime >= now) {
        show(alert.title, alert.body);
        onNotified(alert.id);
      }
      return;
    }

    const delay = fireTime - now;
    if (delay > MAX_TIMEOUT) return;

    timers.push(setTimeout(() => {
      show(alert.title, alert.body);
      onNotified(alert.id);
    }, delay));
  });
}
