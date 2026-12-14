// Pusgada prognoze: cik tiešām tiks norakstīts katrā no nākamajiem mēnešiem.
// Viss tiek atvasināts no abonementu cikla un nākamā maksājuma datuma, tāpēc
// gada abonementa atjaunošana un izmēģinājuma beigas parādās kā lēciens.
import { addMonths, fromISO, nextPaymentISO, MONTHS } from './dates.js';
import { roundCents } from './money.js';

export const FORECAST_MONTHS = 6;

// Summa, kas tiks ieturēta konkrētā datumā (nevis šodien).
export function amountOn(subscription, date) {
  if (subscription?.trialUntil && fromISO(subscription.trialUntil) >= date) return 0;
  if (subscription?.trialUntil && subscription?.amountAfterTrial != null) {
    return roundCents(subscription.amountAfterTrial);
  }
  return roundCents(subscription?.amount);
}

// Viena abonementa norakstījumi konkrētā mēnesī — par PILNU mēnesi.
// Tekošajā mēnesī tiek skaitīti arī jau notikušie maksājumi, citādi pirmais
// mēnesis saraksta būtu mazāks par pārējiem un nesaderētu ar mēneša likmi.
export function chargesInMonth(subscription, year, month, fromDate = new Date()) {
  const monthStart = new Date(year, month, 1);
  const monthEnd = new Date(year, month + 1, 0);
  const step = subscription?.cycle === 'yearly' ? 12 : 1;
  let due = fromISO(nextPaymentISO(subscription, fromDate));
  let guard = 0;
  while (due > monthEnd && guard < 400) { due = addMonths(due, -step); guard += 1; }
  while (due < monthStart && guard < 800) { due = addMonths(due, step); guard += 1; }
  let total = 0;
  while (due <= monthEnd && guard < 1200) {
    total += amountOn(subscription, due);
    due = addMonths(due, step);
    guard += 1;
  }
  return roundCents(total);
}

// Nākamie N mēneši ar kopsummu katram.
export function forecast(subscriptions = [], fromDate = new Date(), count = FORECAST_MONTHS) {
  const months = [];
  for (let index = 0; index < count; index += 1) {
    const date = new Date(fromDate.getFullYear(), fromDate.getMonth() + index, 1);
    const year = date.getFullYear();
    const month = date.getMonth();
    const total = roundCents(
      subscriptions.reduce((sum, sub) => sum + chargesInMonth(sub, year, month, fromDate), 0),
    );
    months.push({ key: `${year}-${month}`, year, month, label: MONTHS[month], total });
  }
  return months;
}

// Kur summa mainās: izmēģinājuma beigas, gada maksājums, jauns plāns.
export function changes(subscriptions = [], fromDate = new Date(), count = FORECAST_MONTHS) {
  const found = [];
  subscriptions.forEach((sub) => {
    let previous = null;
    for (let index = 0; index < count; index += 1) {
      const date = new Date(fromDate.getFullYear(), fromDate.getMonth() + index, 1);
      const value = chargesInMonth(sub, date.getFullYear(), date.getMonth(), fromDate);
      if (previous !== null && Math.abs(value - previous) >= 0.01) {
        found.push({
          id: `${sub.id}-${index}`,
          subscriptionId: sub.id,
          name: sub.name,
          monthIndex: index,
          label: MONTHS[date.getMonth()],
          delta: roundCents(value - previous),
        });
      }
      previous = value;
    }
  });
  return found.sort((a, b) => a.monthIndex - b.monthIndex || Math.abs(b.delta) - Math.abs(a.delta));
}
