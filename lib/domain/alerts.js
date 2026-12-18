// Kas lietotnē parādās kā paziņojums. `lib/notifications.js` tos nosūta ierīcei,
// šis modulis izlemj, par ko vispār ir vērts paziņot, un kā tas tiek pateikts.
import {
  daysUntil, formatLongWeekdayDate, nextPaymentISO, reminderTime,
} from './dates.js';
import { chargeAmount, formatMoney, isInTrial } from './money.js';

// Tālāk par šo priekšā nav ko rādīt: tas vairs nav paziņojums, bet kalendārs.
export const HORIZON_DAYS = 30;

function chargeAlert(sub, today) {
  const dueISO = nextPaymentISO(sub, today);
  const days = daysUntil(dueISO, today);
  const amount = formatMoney(chargeAmount(sub, today));
  const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;

  return {
    id: `${sub.id}:${dueISO}`,
    kind: 'charge',
    subscriptionId: sub.id,
    name: sub.name,
    amount,
    dueISO,
    days,
    title: days === 0
      ? `Today: ${sub.name} ${amount}`
      : `${days === 1 ? 'Tomorrow' : `In ${days} days`}: ${sub.name} ${amount}`,
    body: `On ${formatLongWeekdayDate(dueISO)}, ${amount} will be charged for ${sub.name}. Are you still using this service?`,
    when,
  };
}

function trialAlert(sub, today) {
  const endISO = sub.trialUntil;
  const days = daysUntil(endISO, today);
  const amount = formatMoney(sub.amountAfterTrial || 0);

  return {
    id: `${sub.id}:trial:${endISO}`,
    kind: 'trial',
    subscriptionId: sub.id,
    name: sub.name,
    amount,
    dueISO: endISO,
    days,
    title: days <= 0
      ? `Free trial ends today: ${sub.name}`
      : `Free trial ends ${days === 1 ? 'tomorrow' : `in ${days} days`}: ${sub.name}`,
    body: `After ${formatLongWeekdayDate(endISO)} you’ll pay ${amount} for ${sub.name}. Cancel before then if you don’t want it.`,
    when: days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`,
  };
}

// Viss, par ko lietotne paziņos, agrākais pa priekšu.
export function alertsFor(subscriptions = [], today = new Date()) {
  const list = [];

  subscriptions.forEach((sub) => {
    if (isInTrial(sub, today) && sub.trialUntil) {
      const days = daysUntil(sub.trialUntil, today);
      if (days >= 0 && days <= HORIZON_DAYS) list.push(trialAlert(sub, today));
      return;
    }
    const days = daysUntil(nextPaymentISO(sub, today), today);
    if (days >= 0 && days <= HORIZON_DAYS) list.push(chargeAlert(sub, today));
  });

  return list.sort((a, b) => a.days - b.days || a.title.localeCompare(b.title));
}

// "Jauns" ir tas, kura atgādinājuma brīdis jau ir pienācis un ko lietotājs nav
// aizvēris. Tieši šis skaitlis ir punktiņš uz zvaniņa — nevis mūžīgā sarkanā bumba.
export function isLive(alert, reminderDays, today = new Date()) {
  return reminderTime(alert.dueISO, reminderDays).getTime() <= today.getTime();
}

export function liveAlerts(alerts, settings, dismissed = {}, today = new Date()) {
  if (!settings?.notificationsEnabled) return [];
  const days = Number(settings.reminderDays || 2);
  return alerts.filter((alert) => !dismissed[alert.id] && isLive(alert, days, today));
}
