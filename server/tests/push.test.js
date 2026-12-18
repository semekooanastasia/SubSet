import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp, readConfig } from '../app.js';
import { runOnce } from '../push/scheduler.js';
import { signUp, useServer } from './helpers.js';

const context = useServer();

const DEVICE = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/ierice-1',
  keys: { p256dh: 'p256dh-atslega', auth: 'auth-atslega' },
  timezone: 'Europe/Riga',
  userAgent: 'Mozilla/5.0 (Android)',
};

// Cik ierakstu ir tieši šim cilvēkam. Visi faila testi dzīvo vienā shēmā,
// tāpēc skaitīt visu tabulu nozīmētu skaitīt arī kaimiņu testu ierakstus.
async function countFor(table, email) {
  const { rows } = await context.pool.query(
    `select count(*)::int as count
       from ${table} join users on users.id = ${table}.user_id
      where users.email = $1`,
    [email],
  );
  return rows[0].count;
}

// Sūtītājs, kas neko nesūta, bet pieraksta. Testos uz āru neaiziet nekas.
function recordingSender(outcome = () => ({ ok: true })) {
  const calls = [];
  const send = async (device, payload) => {
    calls.push({ endpoint: device.endpoint, payload });
    return outcome(device, payload);
  };
  return { send, calls };
}

async function addSubscription(token, overrides = {}) {
  const response = await context.request('/api/subscriptions', {
    method: 'POST',
    token,
    body: {
      catalogId: 'netflix',
      name: 'Netflix',
      planLabel: 'Standard',
      amount: 13.99,
      cycle: 'monthly',
      category: 'Entertainment',
      nextPayment: '2027-03-15',
      ...overrides,
    },
  });
  return response.body;
}

test('iestatījumi: noklusējums ir divas dienas un izslēgti paziņojumi', async () => {
  const { token } = await signUp(context);
  const response = await context.request('/api/settings', { token });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { reminderDays: 2, notificationsEnabled: false });
});

test('iestatījumus var mainīt, un tie paliek', async () => {
  const { token } = await signUp(context);

  const changed = await context.request('/api/settings', {
    method: 'PATCH', token, body: { reminderDays: 3, notificationsEnabled: true },
  });
  assert.deepEqual(changed.body, { reminderDays: 3, notificationsEnabled: true });

  const read = await context.request('/api/settings', { token });
  assert.deepEqual(read.body, { reminderDays: 3, notificationsEnabled: true });

  // Daļēja maiņa neaizskar otru lauku.
  const partial = await context.request('/api/settings', {
    method: 'PATCH', token, body: { notificationsEnabled: false },
  });
  assert.deepEqual(partial.body, { reminderDays: 3, notificationsEnabled: false });
});

test('atļautas tikai tehniskajā uzdevumā minētās vērtības', async () => {
  const { token } = await signUp(context);
  for (const reminderDays of [0, 4, 30, 'divas', null]) {
    const response = await context.request('/api/settings', {
      method: 'PATCH', token, body: { reminderDays },
    });
    assert.equal(response.status, 422, String(reminderDays));
    assert.equal(response.body.error.code, 'VALID-01');
  }
  for (const days of [1, 2, 3, 7]) {
    const ok = await context.request('/api/settings', {
      method: 'PATCH', token, body: { reminderDays: days },
    });
    assert.equal(ok.status, 200, String(days));
  }
});

test('iestatījumi bez marķiera neatveras', async () => {
  const response = await context.request('/api/settings');
  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, 'AUTH-01');
});

test('ierīci var pieteikt un noņemt', async () => {
  const { token, email } = await signUp(context);

  const created = await context.request('/api/push/subscriptions', {
    method: 'POST', token, body: DEVICE,
  });
  assert.equal(created.status, 201);
  assert.equal(typeof created.body.id, 'string');

  const { rows } = await context.pool.query(
    'select endpoint, timezone, user_agent from push_subscriptions where endpoint = $1',
    [DEVICE.endpoint],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].endpoint, DEVICE.endpoint);
  assert.equal(rows[0].timezone, 'Europe/Riga');

  const removed = await context.request('/api/push/subscriptions', {
    method: 'DELETE', token, body: { endpoint: DEVICE.endpoint },
  });
  assert.equal(removed.status, 204);
  assert.equal(await countFor('push_subscriptions', email), 0);
});

test('tā pati ierīce otrreiz neveido otru ierakstu', async () => {
  const { token } = await signUp(context);
  await context.request('/api/push/subscriptions', { method: 'POST', token, body: DEVICE });
  await context.request('/api/push/subscriptions', {
    method: 'POST', token, body: { ...DEVICE, timezone: 'Asia/Tokyo' },
  });

  const { rows } = await context.pool.query(
    'select timezone from push_subscriptions where endpoint = $1', [DEVICE.endpoint],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].timezone, 'Asia/Tokyo', 'ieraksts tiek atjaunots, nevis dublēts');
});

test('ja uz vienas ierīces ieiet cits cilvēks, ieraksts pāriet viņam', async () => {
  const first = await signUp(context);
  const second = await signUp(context);

  await context.request('/api/push/subscriptions', { method: 'POST', token: first.token, body: DEVICE });
  await context.request('/api/push/subscriptions', { method: 'POST', token: second.token, body: DEVICE });

  const { rows } = await context.pool.query(
    `select users.email from push_subscriptions
       join users on users.id = push_subscriptions.user_id
      where endpoint = $1`,
    [DEVICE.endpoint],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].email, second.email, 'iepriekšējais lietotājs vairs nesaņem šīs ziņas');
});

test('nederīga adrese un trūkstošas atslēgas netiek pieņemtas', async () => {
  const { token } = await signUp(context);

  for (const endpoint of ['', 'nav-adrese', 'http://fcm.googleapis.com/send/x']) {
    const response = await context.request('/api/push/subscriptions', {
      method: 'POST', token, body: { ...DEVICE, endpoint },
    });
    assert.equal(response.status, 422, endpoint);
    assert.equal(response.body.error.code, 'VALID-01');
  }

  const noKeys = await context.request('/api/push/subscriptions', {
    method: 'POST', token, body: { ...DEVICE, keys: {} },
  });
  assert.equal(noKeys.status, 422);
});

test('bez laikā joslas pieteikšanos nepieņem', async () => {
  // Bez joslas serveris nezina, kad cilvēkam ir deviņi no rīta. Klusējot
  // likt projekta mājas joslu nozīmētu atbildēt "izdarīts" un sūtīt
  // nepareizā laikā, tāpēc atbilde ir kļūda, nevis 201.
  const { token, email } = await signUp(context);

  for (const timezone of [undefined, '', '   ', 'Izdomāta/Josla', 42]) {
    const body = { ...DEVICE };
    if (timezone === undefined) delete body.timezone;
    else body.timezone = timezone;

    const response = await context.request('/api/push/subscriptions', {
      method: 'POST', token, body,
    });
    assert.equal(response.status, 422, String(timezone));
    assert.equal(response.body.error.code, 'VALID-01', String(timezone));
  }

  // Adrese testa failā ir viena, tāpēc jāskatās tieši šī cilvēka ieraksti:
  // kaimiņu testi savus jau ir izveidojuši.
  assert.equal(await countFor('push_subscriptions', email), 0, 'ieraksts netapa');
});

test('josla tiek saglabāta tieši tāda, kāda atsūtīta', async () => {
  // Bāzē vairs nav noklusējuma, tāpēc tas, kas ierakstā stāv, ir tas, ko
  // ierīce tiešām pateica par sevi.
  const { token } = await signUp(context);
  const response = await context.request('/api/push/subscriptions', {
    method: 'POST', token, body: { ...DEVICE, timezone: 'America/New_York' },
  });
  assert.equal(response.status, 201);

  const { rows } = await context.pool.query(
    'select timezone from push_subscriptions where endpoint = $1', [DEVICE.endpoint],
  );
  assert.equal(rows[0].timezone, 'America/New_York');
});

test('plānotājs sūta vienu reizi un atkārtoti vairs nesūta', async () => {
  const { token } = await signUp(context);
  await addSubscription(token);
  await context.request('/api/settings', {
    method: 'PATCH', token, body: { notificationsEnabled: true, reminderDays: 2 },
  });
  await context.request('/api/push/subscriptions', { method: 'POST', token, body: DEVICE });

  const now = new Date('2027-03-13T07:00:00Z'); // Rīgā 09:00
  const first = recordingSender();
  const result = await runOnce(context.pool, first.send, now);

  assert.equal(result.sent, 1);
  assert.equal(first.calls.length, 1);
  assert.ok(first.calls[0].payload.title.includes('Netflix'));
  assert.ok(first.calls[0].payload.title.includes('13,99€'));

  // Otrs gājiens to pašu atgādinājumu vairs nesūta.
  const second = recordingSender();
  const again = await runOnce(context.pool, second.send, now);
  assert.equal(again.sent, 0);
  assert.equal(second.calls.length, 0);
});

test('ar izslēgtiem paziņojumiem netiek sūtīts nekas', async () => {
  const { token } = await signUp(context);
  await addSubscription(token);
  await context.request('/api/push/subscriptions', { method: 'POST', token, body: DEVICE });
  // notificationsEnabled paliek false.

  const sender = recordingSender();
  await runOnce(context.pool, sender.send, new Date('2027-03-13T07:00:00Z'));
  assert.equal(sender.calls.length, 0);
});

test('mirusi ierīce tiek aizmirsta, un atgādinājums netiek atkārtots bezgalīgi', async () => {
  const { token, email } = await signUp(context);
  await addSubscription(token);
  await context.request('/api/settings', {
    method: 'PATCH', token, body: { notificationsEnabled: true },
  });
  await context.request('/api/push/subscriptions', { method: 'POST', token, body: DEVICE });

  // 410 Gone: cilvēks iztīrīja pārlūku vai atinstalēja lietotni.
  const sender = recordingSender(() => ({ ok: false, gone: true, status: 410 }));
  await runOnce(context.pool, sender.send, new Date('2027-03-13T07:00:00Z'));

  assert.equal(sender.calls.length, 1);
  assert.equal(await countFor('push_subscriptions', email), 0, 'mirusi adrese tiek izmesta');
});

test('pārejoša kļūda nenozīmē, ka atgādinājums pazūd', async () => {
  const { token, email } = await signUp(context);
  await addSubscription(token);
  await context.request('/api/settings', {
    method: 'PATCH', token, body: { notificationsEnabled: true },
  });
  await context.request('/api/push/subscriptions', { method: 'POST', token, body: DEVICE });

  const now = new Date('2027-03-13T07:00:00Z');

  // Push pakalpojums nokrita uz brīdi.
  const failing = recordingSender(() => ({ ok: false, gone: false, status: 503 }));
  const first = await runOnce(context.pool, failing.send, now);
  assert.equal(first.sent, 0);
  assert.equal(
    await countFor('push_deliveries', email),
    0,
    'pieteikšanās tiek atsaukta, lai varētu mēģināt vēlreiz',
  );

  // Nākamais gājiens mēģina vēlreiz, un šoreiz izdodas.
  const working = recordingSender();
  const second = await runOnce(context.pool, working.send, now);
  assert.equal(second.sent, 1);
  assert.equal(working.calls.length, 1);
});

test('svešs abonements neiekļūst cita cilvēka paziņojumā', async () => {
  const owner = await signUp(context);
  const stranger = await signUp(context);

  await addSubscription(owner.token);
  for (const account of [owner, stranger]) {
    await context.request('/api/settings', {
      method: 'PATCH', token: account.token, body: { notificationsEnabled: true },
    });
  }
  await context.request('/api/push/subscriptions', {
    method: 'POST', token: owner.token, body: DEVICE,
  });
  await context.request('/api/push/subscriptions', {
    method: 'POST',
    token: stranger.token,
    body: { ...DEVICE, endpoint: 'https://fcm.googleapis.com/fcm/send/ierice-2' },
  });

  const sender = recordingSender();
  await runOnce(context.pool, sender.send, new Date('2027-03-13T07:00:00Z'));

  assert.equal(sender.calls.length, 1);
  assert.equal(sender.calls[0].endpoint, DEVICE.endpoint);
});

test('bez VAPID atslēgām galapunkti godīgi pasaka, ka paziņojumu nav', async () => {
  // Atsevišķa lietotne bez atslēgām — tieši tā, kā tā ceļas CI un pie cilvēka,
  // kas vēl nav neko konfigurējis. Serveris strādā, tikai klusē.
  const config = { ...readConfig({}), logResetLinks: false };
  assert.equal(config.push.enabled, false);

  const server = createApp(context.pool, config).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const key = await fetch(`${base}/api/push/key`);
    assert.equal(key.status, 503);
    assert.equal((await key.json()).error.code, 'PUSH-01');

    // Pārējais serveris turpina strādāt kā parasti.
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).push, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('ar atslēgām publiskā atslēga tiek atdota bez marķiera', async () => {
  const response = await context.request('/api/push/key');
  assert.equal(response.status, 200);
  assert.equal(response.body.publicKey, 'testa-publiska-atslega');
  // Privātā atslēga atbildē nenonāk nekad.
  assert.ok(!JSON.stringify(response.body).includes('privata'));
});
