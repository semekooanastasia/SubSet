import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readConfig } from '../app.js';

test('izstrādē pietiek ar tukšu vidi', () => {
  const config = readConfig({});
  assert.equal(config.port, 4000);
  assert.equal(config.sessionDays, 30);
  assert.equal(config.appOrigin, 'http://localhost:3100');
  assert.deepEqual(config.allowedOrigins, []);
  // Saite žurnālā ir izstrādes ērtība; ražošanā tā tur nedrīkst nonākt.
  assert.equal(config.logResetLinks, true);
});

test('ražošanā trūkstoši mainīgie apstādina palaišanu', () => {
  // Serveris ir publiski pieejams, un lietotne nāk no cita avota. Ja šie
  // mainīgie paliktu uzminēti, serveris klusi atbildētu jebkurai lapai.
  assert.throws(
    () => readConfig({ NODE_ENV: 'production' }),
    /ALLOWED_ORIGINS.*APP_ORIGIN/s,
  );
  assert.throws(
    () => readConfig({ NODE_ENV: 'production', APP_ORIGIN: 'https://subset.lv' }),
    /ALLOWED_ORIGINS/,
  );
});

test('ražošanā ar pilnu vidi saite žurnālā nenonāk', () => {
  const config = readConfig({
    NODE_ENV: 'production',
    APP_ORIGIN: 'https://subset.lv',
    ALLOWED_ORIGINS: 'https://subset.lv, https://www.subset.lv/',
    PORT: '8080',
  });
  assert.equal(config.logResetLinks, false);
  assert.equal(config.port, 8080);
  // Slīpsvītra beigās tiek noņemta: pārlūka `Origin` galvenē tās nav.
  assert.deepEqual(config.allowedOrigins, ['https://subset.lv', 'https://www.subset.lv']);
});

test('adrese ar portu netiek pieņemta par savējo', () => {
  const config = readConfig({ ALLOWED_ORIGINS: 'https://subset.lv' });
  assert.ok(!config.allowedOrigins.includes('https://subset.lv:8443'));
});
