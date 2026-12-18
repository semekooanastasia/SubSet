// Testu palīgi: īsta datubāze, īsts HTTP. Vaicājumi netiek izlikti ar
// viltotiem objektiem — tieši datubāzes uzvedība (unikalitāte, ārējās
// atslēgas, `numeric` tipi) ir tas, ko šeit vērts pārbaudīt.

import { randomUUID } from 'node:crypto';
import { after, before } from 'node:test';
import { createApp, readConfig } from '../app.js';
import { migrate } from '../db/migrate.js';
import { createPool } from '../db/pool.js';

// Atsevišķa bāze testiem: `createdb subset_test`. Izstrādes dati netiek dzēsti.
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgresql://localhost:5432/subset_test';

export function useServer() {
  const context = { request: null, pool: null };

  before(async () => {
    // `node --test` palaiž failus paralēli, un visiem ir viena bāze. Katram
    // failam tiek izveidota sava shēma: tad viena faila dati neparādās otrā
    // un testu secība neko nemaina. Beigās shēma tiek nomesta.
    context.schema = `tests_${randomUUID().replaceAll('-', '')}`;
    const admin = createPool(TEST_DATABASE_URL);
    await admin.query(`create schema "${context.schema}"`);
    await admin.end();

    context.pool = createPool(TEST_DATABASE_URL, {
      options: `-c search_path=${context.schema}`,
    });
    await migrate(context.pool);

    // Paziņojumi testos ir ieslēgti ar izdomātām atslēgām: galapunkti pārbauda
    // tikai to, vai atslēgas vispār ir. Uz āru nekas neaiziet — plānotājs
    // testos saņem savu sūtītāju, un īstais netiek palaists.
    const config = {
      ...readConfig({
        SESSION_DAYS: '30',
        VAPID_PUBLIC_KEY: 'testa-publiska-atslega',
        VAPID_PRIVATE_KEY: 'testa-privata-atslega',
      }),
      logResetLinks: false,
    };
    const server = createApp(context.pool, config).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();

    context.server = server;
    context.baseUrl = `http://127.0.0.1:${port}`;
    context.request = async (path, { method = 'GET', body, token } = {}) => {
      const headers = { Accept: 'application/json', 'X-Client': 'subset-web' };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (token) headers.Authorization = `Bearer ${token}`;

      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await response.text();
      return {
        status: response.status,
        body: text ? JSON.parse(text) : null,
      };
    };
  });

  after(async () => {
    await new Promise((resolve) => context.server.close(resolve));
    await context.pool.end();

    const admin = createPool(TEST_DATABASE_URL);
    await admin.query(`drop schema if exists "${context.schema}" cascade`);
    await admin.end();
  });

  return context;
}

// Jauns konts ar derīgu paroli. E-pasts ir unikāls katram izsaukumam, lai
// testi nesaduras savā starpā.
let counter = 0;

export async function signUp(context, overrides = {}) {
  counter += 1;
  const account = {
    email: `lietotajs${counter}@piemers.lv`,
    name: 'Testa Lietotājs',
    password: 'parole12345',
    ...overrides,
  };
  const response = await context.request('/api/auth/register', {
    method: 'POST',
    body: account,
  });
  return { ...account, response, token: response.body?.token };
}
