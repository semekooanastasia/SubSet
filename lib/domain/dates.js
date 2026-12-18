export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

// Kalendāra režģis sākas ar pirmdienu (sk. CalendarView).
export const WEEKDAYS_SHORT = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export function toISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO() {
  return toISO(new Date());
}

export function addMonths(date, count) {
  const day = date.getDate();
  const result = new Date(date.getFullYear(), date.getMonth() + count, 1);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDay));
  return result;
}

// Maksājuma datums, kas pārritināts uz nākamo aktuālo termiņu.
export function nextPaymentDate(sub, fromDate = new Date()) {
  const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  let date = fromISO(sub.nextPayment);
  let guard = 0;
  while (date < base && guard < 600) {
    date = sub.cycle === 'yearly' ? addMonths(date, 12) : addMonths(date, 1);
    guard += 1;
  }
  return date;
}

export function nextPaymentISO(sub, fromDate = new Date()) {
  return toISO(nextPaymentDate(sub, fromDate));
}

export function daysUntil(iso, fromDate = new Date()) {
  const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const target = fromISO(iso);
  return Math.round((target - base) / 86400000);
}

export function daysLabel(days) {
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

// "Oct 6"
export function formatDate(iso) {
  const d = fromISO(iso);
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

// "October 6, 2026"
export function formatFullDate(iso) {
  const d = fromISO(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const WEEKDAYS_FULL = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
];

// "Thursday, Oct 15" — atgādinājuma tekstā, kur datums jāizlasa bez domāšanas.
export function formatLongWeekdayDate(iso) {
  const d = fromISO(iso);
  return `${WEEKDAYS_FULL[d.getDay()]}, ${formatDate(iso)}`;
}

// "Tue, Oct 6"
export function formatDateWithWeekday(iso) {
  const d = fromISO(iso);
  return `${WEEKDAYS[d.getDay()]}, ${formatDate(iso)}`;
}

// "Thu, Oct 15, 2026"
export function formatDateWithWeekdayYear(iso) {
  return `${formatDateWithWeekday(iso)}, ${fromISO(iso).getFullYear()}`;
}

// Atgādinājums tiek rādīts un nosūtīts N dienas pirms maksājuma, plkst. 09:00.
export const REMINDER_HOUR = 9;

export function reminderTime(dueISO, days) {
  const due = fromISO(dueISO);
  const date = new Date(due.getFullYear(), due.getMonth(), due.getDate() - Number(days || 0));
  date.setHours(REMINDER_HOUR, 0, 0, 0);
  return date;
}

// "Tue, Oct 13 09:00"
export function formatReminder(dueISO, days) {
  const date = reminderTime(dueISO, days);
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return `${formatDateWithWeekday(toISO(date))} ${time}`;
}

// Īsā atzīme kartītē: "TODAY", "TOMORROW", "IN 8 DAYS".
export function shortDaysBadge(days) {
  if (days <= 0) return 'TODAY';
  if (days === 1) return 'TOMORROW';
  return `IN ${days} DAYS`;
}
