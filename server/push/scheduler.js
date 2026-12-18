// Plānotājs: kam un kad jāsūta atgādinājums.
//
// Paziņojuma tekstu šis modulis neraksta. To veido `lib/domain/alerts.js` —
// tas pats modulis, no kura tekstu ņem paziņojumu ekrāns. Otrs teksta
// variants nozīmētu, ka ekrānā un telefonā raksta dažādi, un agri vai vēlu
// tie atšķirtos.

import { REMINDER_HOUR } from '../../lib/domain/dates.js';
import { alertsFor } from '../../lib/domain/alerts.js';
import {
  claimDelivery, forgetEndpoint, listDevices, listRecipients, pruneDeliveries, releaseDelivery,
} from '../db/push.js';
import { listSubscriptions } from '../db/subscriptions.js';
import { localDateObject, shiftDays, zonedInstant } from '../lib/timezone.js';

// Ko redzēs cilvēks. `alertId` un `subscriptionId` ir tie paši, ar kuriem
// strādā lietotne, tāpēc pieskaroties var atvērt tieši to abonementu.
export function toPayload(alert) {
  return {
    alertId: alert.id,
    subscriptionId: alert.subscriptionId,
    kind: alert.kind,
    title: alert.title,
    body: alert.body,
    url: `/abonements/${alert.subscriptionId}`,
  };
}

// Atgādinājumi, kuru brīdis vienam cilvēkam jau ir pienācis.
//
// Dienu skaits tiek rēķināts pēc cilvēka vietējā datuma, nevis pēc servera:
// ja serveris stāv citā joslā, tie var atšķirties par veselu dienu.
export function dueAlerts({ subscriptions, reminderDays, timezone }, now = new Date()) {
  const today = localDateObject(timezone, now);
  return alertsFor(subscriptions, today).filter((alert) => {
    const remindOn = shiftDays(alert.dueISO, -Number(reminderDays));
    return zonedInstant(remindOn, REMINDER_HOUR, timezone).getTime() <= now.getTime();
  });
}

// Viens plānotāja gājiens. `send` tiek padots no ārpuses, tāpēc testos to var
// aizstāt un pārbaudīt izvēli, neko nesūtot uz āru.
export async function runOnce(pool, send, now = new Date(), log = () => {}) {
  const recipients = await listRecipients(pool);
  let sent = 0;
  let skipped = 0;

  for (const recipient of recipients) {
    const subscriptions = await listSubscriptions(pool, recipient.userId);
    const alerts = dueAlerts({ ...recipient, subscriptions }, now);

    for (const alert of alerts) {
      // Vispirms pieteikšanās, tad sūtīšana: tā divi gājieni, kas sanāk
      // reizē, nenosūta vienu paziņojumu divreiz.
      if (!(await claimDelivery(pool, recipient.userId, alert.id))) {
        skipped += 1;
        continue;
      }

      const devices = await listDevices(pool, recipient.userId);
      const payload = toPayload(alert);
      let delivered = 0;
      let retryable = 0;

      for (const device of devices) {
        const result = await send(device, payload);
        if (result.ok) delivered += 1;
        else if (result.gone) await forgetEndpoint(pool, device.endpoint);
        else retryable += 1;
      }

      if (delivered > 0) {
        sent += 1;
        continue;
      }

      // Neviena ierīce nesaņēma. Ja iemesls bija pārejošs, pieteikšanās tiek
      // atsaukta, lai nākamais gājiens mēģinātu vēlreiz; ja visas ierīces
      // bija mirušas, atkārtot nav ko.
      if (retryable > 0) {
        await releaseDelivery(pool, recipient.userId, alert.id);
        log(`neizdevās nosūtīt ${alert.id}, mēģinās vēlreiz`);
      }
    }
  }

  await pruneDeliveries(pool);
  return { recipients: recipients.length, sent, skipped };
}

// Plānotājs, kas griežas servera dzīves laikā. Atgriež apturēšanas funkciju.
export function startScheduler(pool, send, { intervalMinutes = 15, log = () => {} } = {}) {
  let running = false;

  const tick = async () => {
    // Ja iepriekšējais gājiens vēl nav beidzies, šis tiek izlaists: divi
    // paralēli gājieni nekā nepaātrina, bet datubāzi noslogo.
    if (running) return;
    running = true;
    try {
      const result = await runOnce(pool, send, new Date(), log);
      if (result.sent > 0) log(`nosūtīti ${result.sent} atgādinājumi`);
    } catch (error) {
      // Kļūda vienā gājienā nedrīkst apturēt plānotāju uz visiem laikiem.
      log(`plānotāja kļūda: ${error.message}`);
    } finally {
      running = false;
    }
  };

  const timer = setInterval(tick, intervalMinutes * 60 * 1000);
  // Taimeris nedrīkst turēt procesu dzīvu, kad viss pārējais jau ir beidzies.
  timer.unref?.();
  tick();

  return () => clearInterval(timer);
}
