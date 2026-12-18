import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createECDH, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import https from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { generateVAPIDKeys } from 'web-push';
import { configureWebPush, createSender } from '../push/vapid.js';

// Līdz šim visi plānotāja testi lietoja izliktu sūtītāju, tāpēc īstais ceļš —
// VAPID paraksts un ķermeņa šifrēšana — nebija izpildīts ne reizi. Telefonu
// šeit aizstāt nevar, bet visu, kas notiek līdz tīklam, var: push pakalpojuma
// vietā stāv savs serveris, un tiek pārbaudīts, ko tam tiešām atsūta.
//
// Serveris ir jāceļ ar TLS: `web-push` sūta ar `https.request` neatkarīgi no
// adreses, tāpēc parasts http serveris nesagaida pat pirmo baitu. Sertifikātu
// uztaisa testa laikā un uzticas tikai tam vienam.

let service;
let baseUrl;
let certDir;
let received = [];
let respondWith = { status: 201 };

before(async () => {
  certDir = mkdtempSync(join(tmpdir(), 'subset-push-'));
  execFileSync('openssl', [
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
    '-keyout', join(certDir, 'atslega.pem'),
    '-out', join(certDir, 'sertifikats.pem'),
    '-days', '1', '-subj', '/CN=127.0.0.1',
    '-addext', 'subjectAltName=IP:127.0.0.1',
  ], { stdio: 'ignore' });

  const key = readFileSync(join(certDir, 'atslega.pem'));
  const cert = readFileSync(join(certDir, 'sertifikats.pem'));

  // Pārbaude paliek ieslēgta: uzticas tieši šim sertifikātam, nevis visiem.
  https.globalAgent.options.ca = cert;

  service = https.createServer({ key, cert }, (req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      received.push({
        method: req.method,
        path: req.url,
        headers: req.headers,
        body: Buffer.concat(chunks),
      });
      res.writeHead(respondWith.status);
      res.end();
    });
  }).listen(0, '127.0.0.1');

  await new Promise((resolve) => service.once('listening', resolve));
  baseUrl = `https://127.0.0.1:${service.address().port}`;

  // Īstas VAPID atslēgas, nevis izdomātas rindas: `web-push` ar tādām
  // parakstīt neprot, un tieši tas šeit ir jāpārbauda.
  const keys = generateVAPIDKeys();
  configureWebPush({
    enabled: true,
    publicKey: keys.publicKey,
    privateKey: keys.privateKey,
    subject: 'mailto:subset@example.com',
  });
});

after(async () => {
  await new Promise((resolve) => service.close(resolve));
  rmSync(certDir, { recursive: true, force: true });
});

// Ierīce ar īstu atslēgu pāri: ķermeni šifrē ar to, un izdomāta rinda
// šifrēšanu neizturētu.
function fakeDevice(path = '/ierice-1') {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return {
    endpoint: `${baseUrl}${path}`,
    p256dh: ecdh.getPublicKey().toString('base64url'),
    auth: randomBytes(16).toString('base64url'),
  };
}

const PAYLOAD = {
  alertId: 'abonements:2027-03-15',
  subscriptionId: 'abonements',
  kind: 'charge',
  title: 'In 2 days: Netflix 13,99€',
  body: 'On Monday, Mar 15, 13,99€ will be charged for Netflix.',
  url: '/abonements/abonements',
};

test('ziņa tiek parakstīta ar VAPID un nosūtīta šifrēta', async () => {
  received = [];
  respondWith = { status: 201 };

  const result = await createSender()(fakeDevice(), PAYLOAD);
  assert.deepEqual(result, { ok: true });
  assert.equal(received.length, 1);

  const request = received[0];
  assert.equal(request.method, 'POST');
  assert.equal(request.path, '/ierice-1');

  // VAPID paraksts: pēc tā push pakalpojums zina, ka ziņa nāk no šī servera.
  assert.match(request.headers.authorization ?? '', /^vapid /i);
  assert.ok(request.headers.authorization.includes('t='), 'parakstā ir marķieris');
  assert.ok(request.headers.authorization.includes('k='), 'parakstā ir publiskā atslēga');

  // Ķermenis ir šifrēts: push pakalpojums satura nekad neredz.
  assert.equal(request.headers['content-encoding'], 'aes128gcm');
  assert.ok(request.body.length > 0);

  const asText = request.body.toString('utf8');
  assert.ok(!asText.includes('Netflix'), 'nosaukums ķermenī nav salasāms');
  assert.ok(!asText.includes('13,99'), 'summa ķermenī nav salasāma');
  assert.ok(!asText.includes('abonements:2027-03-15'), 'brīdinājuma numurs nav salasāms');

  assert.ok(Number(request.headers.ttl) > 0, 'ziņai ir dzīves ilgums');
});

test('404 un 410 nozīmē, ka ierīce ir mirusi', async () => {
  for (const status of [404, 410]) {
    received = [];
    respondWith = { status };
    const result = await createSender()(fakeDevice(`/mirusi-${status}`), PAYLOAD);
    assert.equal(result.ok, false, String(status));
    assert.equal(result.gone, true, String(status));
    assert.equal(result.status, status, String(status));
  }
});

test('pārejoša kļūda netiek uzskatīta par mirušu ierīci', async () => {
  // 429 un 5xx: push pakalpojums ir noslogots vai nokritis uz brīdi. Ierīci
  // izmest par to būtu nepareizi — cilvēks paziņojumus vairs nesaņemtu nekad.
  for (const status of [429, 500, 503]) {
    received = [];
    respondWith = { status };
    const result = await createSender()(fakeDevice(`/klusda-${status}`), PAYLOAD);
    assert.equal(result.ok, false, String(status));
    assert.equal(result.gone, false, String(status));
    assert.equal(result.status, status, String(status));
  }
});

test('nesasniedzama adrese nenomet serveri', async () => {
  // Pats push pakalpojums var nebūt pieejams: tīkla kļūda nedrīkst izkrist
  // ārā kā neapstrādāts solījums un apturēt plānotāju.
  const device = fakeDevice();
  device.endpoint = 'https://127.0.0.1:1/nav-neviena';

  const result = await createSender()(device, PAYLOAD);
  assert.equal(result.ok, false);
  assert.equal(result.gone, false);
  assert.equal(result.status, 0, 'bez atbildes statusa nav');
});
