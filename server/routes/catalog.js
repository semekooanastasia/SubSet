import { Router } from 'express';
import { listCatalog } from '../db/catalog.js';
import { requireAuth } from '../lib/auth-middleware.js';

export function catalogRoutes(pool) {
  const router = Router();

  // Katalogs ir vienāds visiem, bet autorizācija tiek prasīta tāpat kā testa
  // serverī: tas ir lietotnes iekšējais saraksts, nevis publisks galapunkts.
  router.get('/', requireAuth(pool), async (req, res) => {
    res.json({ items: await listCatalog(pool) });
  });

  return router;
}
