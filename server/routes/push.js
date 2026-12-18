import { Router } from 'express';
import { deleteSubscription, saveSubscription } from '../db/push.js';
import { requireAuth } from '../lib/auth-middleware.js';
import { fail } from '../lib/errors.js';
import { isValidTimeZone } from '../lib/timezone.js';

// Adrese nāk no pārlūka un aiziet atpakaļ uz push pakalpojumu, tāpēc tā tiek
// pārbaudīta: `https`, nevis jebkāda rinda, ko klients iedomājies.
function requireEndpoint(value) {
  const endpoint = String(value ?? '').trim();
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    throw fail(422, 'VALID-01', 'A push endpoint is required.');
  }
  if (url.protocol !== 'https:') throw fail(422, 'VALID-01', 'The push endpoint must be https.');
  if (endpoint.length > 1024) throw fail(422, 'VALID-01', 'The push endpoint is too long.');
  return endpoint;
}

export function pushRoutes(pool, pushConfig) {
  const router = Router();

  // Publiskā VAPID atslēga. Bez autorizācijas: tā pēc definīcijas ir publiska,
  // un pārlūkam tā vajadzīga, pirms vēl ir ar ko parakstīties.
  router.get('/key', (req, res) => {
    if (!pushConfig.enabled) {
      throw fail(503, 'PUSH-01', 'Push notifications are not configured on this server.');
    }
    res.json({ publicKey: pushConfig.publicKey });
  });

  router.post('/subscriptions', requireAuth(pool), async (req, res) => {
    if (!pushConfig.enabled) {
      throw fail(503, 'PUSH-01', 'Push notifications are not configured on this server.');
    }

    const endpoint = requireEndpoint(req.body?.endpoint);
    const p256dh = String(req.body?.keys?.p256dh ?? '').trim();
    const auth = String(req.body?.keys?.auth ?? '').trim();
    if (!p256dh || !auth) throw fail(422, 'VALID-01', 'Push keys are required.');

    // Josla nāk no ierīces, un bez tās serveris nezina, kad cilvēkam ir
    // deviņi no rīta. Agrāk šeit klusi stājās projekta mājas josla: atbilde
    // bija 201, bet cilvēkam ārpus Latvijas atgādinājums aizietu nepareizā
    // laikā, un neviens to neuzzinātu. Labāk pateikt uzreiz un skaļi.
    const timezone = String(req.body?.timezone ?? '').trim();
    if (!timezone) throw fail(422, 'VALID-01', 'A time zone is required.');
    if (!isValidTimeZone(timezone)) {
      throw fail(422, 'VALID-01', 'The time zone is not recognised.');
    }
    const userAgent = String(req.body?.userAgent ?? '').slice(0, 300) || null;

    const id = await saveSubscription(pool, req.user.id, {
      endpoint, p256dh, auth, timezone, userAgent,
    });
    res.status(201).json({ id });
  });

  router.delete('/subscriptions', requireAuth(pool), async (req, res) => {
    const endpoint = String(req.body?.endpoint ?? '').trim();
    if (!endpoint) throw fail(422, 'VALID-01', 'A push endpoint is required.');
    // Svešas vai jau noņemtas adreses dzēšana atbild tāpat: pēc atbildes
    // nevar pārbaudīt, kuras adreses sistēmā ir.
    await deleteSubscription(pool, req.user.id, endpoint);
    res.status(204).end();
  });

  return router;
}
