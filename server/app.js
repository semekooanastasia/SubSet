import express from 'express';
import { errorHandler, fail } from './lib/errors.js';
import { authRoutes } from './routes/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { pushRoutes } from './routes/push.js';
import { settingsRoutes } from './routes/settings.js';
import { subscriptionRoutes } from './routes/subscriptions.js';
import { readPushConfig } from './push/vapid.js';

export function readConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';

  const config = {
    production,
    // Izvietošanas vide pati pasaka portu caur PORT; 4000 ir izstrādei, lai
    // sakristu ar testa serveri un lietotnē nebūtu jāmaina adrese.
    port: Number(env.PORT || 4000),
    sessionDays: Number(env.SESSION_DAYS || 30),
    appOrigin: (env.APP_ORIGIN || 'http://localhost:3100').replace(/\/$/, ''),
    // Tukšs saraksts izstrādē nozīmē "jebkura adrese": lietotni atver gan pa
    // localhost, gan pa tīkla adresi telefonā. Ražošanā tas nav pieļaujams,
    // un tālāk tas tiek aizliegts.
    allowedOrigins: String(env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((origin) => origin.trim().replace(/\/$/, ''))
      .filter(Boolean),
    // Paroles atjaunošanas saite žurnālā: tikai izstrādē. Ražošanā žurnālus
    // lasa vairāk cilvēku nekā pastu, un saite ir tikpat laba kā parole.
    logResetLinks: !production,
    // Bez VAPID atslēgām serveris strādā tālāk, tikai bez paziņojumiem.
    push: readPushConfig(env),
  };

  // Ražošanā trūkstošs mainīgais ir jāpamana uzreiz, nevis tad, kad serveris
  // jau mēnesi atbild uz svešiem pieprasījumiem ar noklusējuma vērtībām.
  // Serveris ir publiski pieejams, un lietotne nāk no cita avota, tāpēc
  // tieši šie divi mainīgie nedrīkst palikt uzminēti.
  if (production) {
    const missing = [];
    if (config.allowedOrigins.length === 0) missing.push('ALLOWED_ORIGINS');
    if (!env.APP_ORIGIN) missing.push('APP_ORIGIN');
    if (missing.length > 0) {
      throw new Error(
        `Ražošanā obligāti jānorāda: ${missing.join(', ')}. Skatīt server/.env.example.`,
      );
    }
  }

  return config;
}

// CORS ar rokām, nevis ar bibliotēku: galvenes ir tieši tās pašas, ko atdeva
// testa serveris, un tās var izlasīt vienā vietā.
//
// Piezīme par to, ko CORS dara un ko nedara: tas ir pārlūka mehānisms.
// Pieprasījums bez `Origin` galvenes (mobilā lietotne, curl) tam nemaz
// nepakļaujas, tāpēc CORS nav aizsardzība — aizsardzība ir marķieris.
// Šeit tas tikai nosaka, kuras lapas drīkst izlasīt atbildi.
function cors(allowedOrigins) {
  return (req, res, next) => {
    const origin = String(req.headers.origin || '').replace(/\/$/, '');
    const allowed = allowedOrigins.length === 0 || allowedOrigins.includes(origin);

    // Atdota tiek pati adrese, nevis `*`: ar zvaigznīti pārlūks neļautu
    // sūtīt pieprasījumus ar akreditācijas datiem, ja tādi kādreiz parādīsies.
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
      // `push` pasaka, vai paziņojumi ir ieslēgti šajā vidē. Noslēpumu te nav:
      // tikai "ir atslēgas" vai "nav".
      res.json({ status: 'ok', database: 'ok', push: config.push.enabled });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'down' });
    }
  });

  app.use('/api/auth', authRoutes(pool, config));
  app.use('/api/push', pushRoutes(pool, config.push));
  app.use('/api/settings', settingsRoutes(pool));
  app.use('/api/catalog', catalogRoutes(pool));
  app.use('/api/subscriptions', subscriptionRoutes(pool));

  app.use((req) => {
    throw fail(404, 'HTTP-404', `Unknown path: ${req.method} ${req.path}`);
  });

  app.use(errorHandler);

  return app;
}
