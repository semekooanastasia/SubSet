import { Router } from 'express';
import { getSettings, saveSettings } from '../db/push.js';
import { requireAuth } from '../lib/auth-middleware.js';
import { fail } from '../lib/errors.js';

// Tehniskajā uzdevumā atļautās vērtības: diena, divas, trīs vai nedēļa.
// Noklusējums ir divas — prasība ir "precīzi 48 stundas pirms maksājuma".
export const REMINDER_CHOICES = [1, 2, 3, 7];

export function settingsRoutes(pool) {
  const router = Router();
  router.use(requireAuth(pool));

  router.get('/', async (req, res) => {
    res.json(await getSettings(pool, req.user.id));
  });

  router.patch('/', async (req, res) => {
    const changes = {};

    if (req.body?.reminderDays !== undefined) {
      const days = Number(req.body.reminderDays);
      if (!REMINDER_CHOICES.includes(days)) {
        throw fail(422, 'VALID-01', `Reminder days must be one of ${REMINDER_CHOICES.join(', ')}.`);
      }
      changes.reminderDays = days;
    }

    if (req.body?.notificationsEnabled !== undefined) {
      if (typeof req.body.notificationsEnabled !== 'boolean') {
        throw fail(422, 'VALID-01', 'notificationsEnabled must be true or false.');
      }
      changes.notificationsEnabled = req.body.notificationsEnabled;
    }

    // Noformējums (`theme`) uz serveri nenonāk: tas ir par ierīci, ne par kontu.
    if (Object.keys(changes).length === 0) {
      res.json(await getSettings(pool, req.user.id));
      return;
    }

    res.json(await saveSettings(pool, req.user.id, changes));
  });

  return router;
}
