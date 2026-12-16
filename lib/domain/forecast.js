// Pusgada prognoze: cik tiešām tiks norakstīts katrā no nākamajiem mēnešiem.
// Viss tiek atvasināts no abonementu cikla un nākamā maksājuma datuma, tāpēc
// gada abonementa atjaunošana un izmēģinājuma beigas parādās kā lēciens.
import { addMonths, fromISO, nextPaymentISO, toISO, MONTHS } from './dates.js';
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

// Viena abonementa norakstījumi konkrētā mēnesī — par PILNU mēnesi, katrs
// ar savu datūmu. Tekošajā mēnesī tiek skaitīti arī jau notikušie maksājumi,
// citādi pirmais mēnesis būtu mazāks par pārējiem un nesaderētu ar mēneša likmi.
export function chargeDatesInMonth(subscription, year, month, fromDate = new Date()) {
  const monthStart = new Date(year, month, 1);
  const monthEnd = new Date(year, month + 1, 0);
  const step = subscription?.cycle === 'yearly' ? 12 : 1;
  let due = fromISO(nextPaymentISO(subscription, fromDate));
  let guard = 0;
  while (due > monthEnd && guard < 400) { due = addMonths(due, -step); guard += 1; }
  while (due < monthStart && guard < 800) { due = addMonths(due, step); guard += 1; }
  const list = [];
  while (due <= monthEnd && guard < 1200) {
    list.push({ iso: toISO(due), amount: amountOn(subscription, due) });
    due = addMonths(due, step);
    guard += 1;
  }
  return list;
}

// Tikai kopsumma — to lieto kolonnu diagramma.
export function chargesInMonth(subscription, year, month, fromDate = new Date()) {
  return roundCents(
    chargeDatesInMonth(subscription, year, month, fromDate)
      .reduce((sum, item) => sum + item.amount, 0),
  );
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

// Viena mēneša detaļas: katrs norakstījums atsevišķi un tas, kas šajā mēnesī
// atšķiras no iepriekšējā. Bez šī kolonnu diagramma pasaka tikai summu, bet ne
// to, kurš abonements to izmainīja — tieši to lietotājs grib uzzināt, uzsitot
// uz kolonnas.
export function monthDetail(subscriptions = [], monthIndex = 0, fromDate = new Date()) {
  const date = new Date(fromDate.getFullYear(), fromDate.getMonth() + monthIndex, 1);
  const year = date.getFullYear();
  const month = date.getMonth();
  const before = new Date(fromDate.getFullYear(), fromDate.getMonth() + monthIndex - 1, 1);
  const hasPrevious = monthIndex > 0;

  const charges = [];
  const diffs = [];
  let total = 0;
  let previousTotal = 0;

  subscriptions.forEach((sub) => {
    chargeDatesInMonth(sub, year, month, fromDate).forEach((charge) => {
      total += charge.amount;
      charges.push({
        subscriptionId: sub.id,
        name: sub.name,
        catalogId: sub.catalogId ?? null,
        category: sub.category,
        iso: charge.iso,
        amount: roundCents(charge.amount),
      });
    });

    if (!hasPrevious) return;
    const was = chargesInMonth(sub, before.getFullYear(), before.getMonth(), fromDate);
    const now = chargesInMonth(sub, year, month, fromDate);
    previousTotal += was;
    if (Math.abs(now - was) >= 0.01) {
      diffs.push({
        subscriptionId: sub.id,
        name: sub.name,
        catalogId: sub.catalogId ?? null,
        category: sub.category,
        cycle: sub.cycle,
        was: roundCents(was),
        now: roundCents(now),
        delta: roundCents(now - was),
      });
    }
  });

  charges.sort((a, b) => a.iso.localeCompare(b.iso));
  diffs.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  return {
    key: `${year}-${month}`,
    year,
    month,
    label: MONTHS[month],
    total: roundCents(total),
    previousLabel: hasPrevious ? MONTHS[before.getMonth()] : null,
    previousTotal: hasPrevious ? roundCents(previousTotal) : null,
    charges,
    diffs,
  };
}
