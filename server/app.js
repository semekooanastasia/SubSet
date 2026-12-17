import express from 'express';
import { errorHandler, fail } from './lib/errors.js';
import { authRoutes } from './routes/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { subscriptionRoutes } from './routes/subscriptions.js';

export function readConfig(env = process.env) {
  return {
    port: Number(env.PORT || 4000),
    sessionDays: Number(env.SESSION_DAYS || 30),
    appOrigin: (env.APP_ORIGIN || 'http://localhost:3100').replace(/\/$/, ''),
    // Tukšs saraksts nozīmē "jebkura adrese". Tas der izstrādē, kur lietotne
    // tiek atvērta gan pa localhost, gan pa tīkla adresi telefonā.
    allowedOrigins: String(env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((origin) => origin.trim().replace(/\/$/, ''))
      .filter(Boolean),
    // Paroles atjaunošanas saite žurnālā: tikai izstrādē. Ražošanā žurnālus
    // lasa vairāk cilvēku nekā pastu, un saite ir tikpat laba kā parole.
    logResetLinks: env.NODE_ENV !== 'production',
  };
}

// CORS ar rokām, nevis ar bibliotēku: galvenes ir tieši tās pašas, ko atdeva
// testa serveris, un tās var izlasīt vienā vietā.
function cors(allowedOrigins) {
  return (req, res, next) => {
    const origin = String(req.headers.origin || '').replace(/\/$/, '');
    const allowed = allowedOrigins.length === 0 || allowedOrigins.includes(origin);

    if (allowed && origin) res.setHeader('Access-Control-Allow-Origin', origin);
    else if (allowedOrigins.length === 0) res.setHeader('Access-Control-Allow-Origin', '*');

    // Atbilde ir atkarīga no `Origin`, tāpēc starpniekserveris nedrīkst vienam
    // lietotājam izsniegt otram sagatavotu atbildi.
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Client');
    res.setHeader('Access-Control-Max-Age', '600');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };
}

export function createApp(pool, config = readConfig()) {
  const app = express();

  app.disable('x-powered-by');
  app.use(cors(config.allowedOrigins));
  // Ierobežojums ķermenim: abonements ir daži lauki, un megabaitu liels
  // pieprasījums nozīmē tikai mēģinājumu aizņemt serverim atmiņu.
  app.use(express.json({ limit: '64kb' }));

  // Veselības pārbaude bez autorizācijas: pēc tās izvietošanas vide saprot,
  // vai serveris ir pacēlies. Pārbaudīta tiek arī datubāze — serveris, kas
  // atbild, bet nevar lasīt datus, no malas izskatās vesels.
  app.get('/api/health', async (req, res) => {
    try {
      await pool.query('select 1');
      res.json({ status: 'ok', database: 'ok' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'down' });
    }
  });

  app.use('/api/auth', authRoutes(pool, config));
  app.use('/api/catalog', catalogRoutes(pool));
  app.use('/api/subscriptions', subscriptionRoutes(pool));

  app.use((req) => {
    throw fail(404, 'HTTP-404', `Unknown path: ${req.method} ${req.path}`);
  });

  app.use(errorHandler);

  return app;
}
