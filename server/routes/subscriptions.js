import { Router } from 'express';
import {
  deleteSubscription,
  findSubscription,
  insertSubscription,
  listSubscriptions,
  updateSubscription,
} from '../db/subscriptions.js';
import { requireAuth } from '../lib/auth-middleware.js';
import { errors, fail } from '../lib/errors.js';
import { pickFields, validateSubscription } from '../lib/validate.js';

// Svešs katalogs netiek pieņemts: `catalog_id` ir ārējā atslēga, un bāze
// atraida nezināmu vērtību ar 23503. Lietotājam tā ir nederīga ievade,
// nevis servera kļūda.
const FOREIGN_KEY_VIOLATION = '23503';

// Identifikators līgumā ir uuid. Nederīgu tekstu PostgreSQL atraida ar kļūdu
// (22P02), tāpēc forma tiek pārbaudīta pirms vaicājuma — citādi "abc" ceļā
// kļūtu par 500 kļūdu, nevis par godīgu 404.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function subscriptionRoutes(pool) {
  const router = Router();
  router.use(requireAuth(pool));

  router.get('/', async (req, res) => {
    res.json({ items: await listSubscriptions(pool, req.user.id) });
  });

  router.post('/', async (req, res) => {
    const value = validateSubscription(pickFields(req.body));
    try {
      res.status(201).json(await insertSubscription(pool, req.user.id, value));
    } catch (error) {
      if (error?.code === FOREIGN_KEY_VIOLATION) {
        throw fail(422, 'VALID-01', 'Unknown catalog service.');
      }
      throw error;
    }
  });

  // Visi trīs ceļi ar identifikatoru prasa, lai abonements piederētu tam,
  // kurš jautā. Svešs abonements atbild ar 404, nevis 403: citādi pēc atbildes
  // varētu pa vienam pārbaudīt, kuri identifikatori sistēmā vispār ir.
  router.get('/:id', async (req, res) => {
    if (!UUID.test(req.params.id)) throw errors.notFound();
    const subscription = await findSubscription(pool, req.user.id, req.params.id);
    if (!subscription) throw errors.notFound();
    res.json(subscription);
  });

  router.patch('/:id', async (req, res) => {
    if (!UUID.test(req.params.id)) throw errors.notFound();
    const value = validateSubscription(pickFields(req.body), { partial: true });
    try {
      const updated = await updateSubscription(pool, req.user.id, req.params.id, value);
      if (!updated) throw errors.notFound();
      res.json(updated);
    } catch (error) {
      if (error?.code === FOREIGN_KEY_VIOLATION) {
        throw fail(422, 'VALID-01', 'Unknown catalog service.');
      }
      throw error;
    }
  });

  router.delete('/:id', async (req, res) => {
    if (!UUID.test(req.params.id)) throw errors.notFound();
    const removed = await deleteSubscription(pool, req.user.id, req.params.id);
    if (!removed) throw errors.notFound();
    res.status(204).end();
  });

  return router;
}
