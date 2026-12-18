import assert from 'node:assert/strict';
import { test } from 'node:test';
import { signUp, useServer } from './helpers.js';

const context = useServer();

const NETFLIX = {
  catalogId: 'netflix',
  name: 'Netflix',
  planLabel: 'Standard',
  amount: 13.99,
  cycle: 'monthly',
  category: 'Entertainment',
  nextPayment: '2027-03-01',
  trialUntil: null,
  amountAfterTrial: null,
};

test('jaunam kontam saraksts ir tukšs', async () => {
  const { token } = await signUp(context);
  const response = await context.request('/api/subscriptions', { token });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { items: [] });
});

test('pievienošana atdod abonementu tādā formā, kādu gaida lietotne', async () => {
  const { token } = await signUp(context);
  const created = await context.request('/api/subscriptions', {
    method: 'POST', token, body: NETFLIX,
  });

  assert.equal(created.status, 201);
  assert.equal(typeof created.body.id, 'string');
  // Summa ir skaitlis, nevis teksts: PostgreSQL `numeric` pēc noklusējuma
  // atnāktu kā "13.99", un lietotnes kopsummas tad saliktos ar burtiem.
  assert.equal(created.body.amount, 13.99);
  assert.equal(typeof created.body.amount, 'number');
  // Datums paliek "YYYY-MM-DD", nevis kļūst par laika zīmogu.
  assert.equal(created.body.nextPayment, '2027-03-01');

  const { id, ...rest } = created.body;
  assert.deepEqual(rest, NETFLIX);
});

test('saraksts ir kārtots pēc tuvākā maksājuma', async () => {
  const { token } = await signUp(context);
  for (const nextPayment of ['2027-05-10', '2027-01-20', '2027-03-05']) {
    await context.request('/api/subscriptions', {
      method: 'POST', token, body: { ...NETFLIX, catalogId: null, name: nextPayment, nextPayment },
    });
  }
  const { body } = await context.request('/api/subscriptions', { token });
  assert.deepEqual(body.items.map((item) => item.nextPayment), [
    '2027-01-20', '2027-03-05', '2027-05-10',
  ]);
});

test('izmēģinājuma abonements ar nulles summu tiek saglabāts', async () => {
  const { token } = await signUp(context);
  const created = await context.request('/api/subscriptions', {
    method: 'POST',
    token,
    body: {
      ...NETFLIX,
      catalogId: 'duolingo',
      name: 'Duolingo Super',
      amount: 0,
      trialUntil: '2027-03-01',
      amountAfterTrial: 12.99,
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.amount, 0);
  assert.equal(created.body.trialUntil, '2027-03-01');
  assert.equal(created.body.amountAfterTrial, 12.99);
});

test('trūkstoši lauki atdod VALID-01', async () => {
  const { token } = await signUp(context);
  const response = await context.request('/api/subscriptions', {
    method: 'POST', token, body: { name: '', amount: 'nav skaitlis' },
  });
  assert.equal(response.status, 422);
  assert.equal(response.body.error.code, 'VALID-01');
});

test('nezināms kataloga pakalpojums netiek pieņemts', async () => {
  const { token } = await signUp(context);
  const response = await context.request('/api/subscriptions', {
    method: 'POST', token, body: { ...NETFLIX, catalogId: 'nav-taada' },
  });
  assert.equal(response.status, 422);
  assert.equal(response.body.error.code, 'VALID-01');
});

test('daļējs labojums maina tikai norādīto', async () => {
  const { token } = await signUp(context);
  const { body: created } = await context.request('/api/subscriptions', {
    method: 'POST', token, body: NETFLIX,
  });

  const updated = await context.request(`/api/subscriptions/${created.id}`, {
    method: 'PATCH', token, body: { amount: 19.99, planLabel: 'Premium' },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.amount, 19.99);
  assert.equal(updated.body.planLabel, 'Premium');
  assert.equal(updated.body.name, 'Netflix', 'pārējie lauki paliek');
  assert.equal(updated.body.id, created.id);
});

test('labojums nevar pārrakstīt identifikatoru vai īpašnieku', async () => {
  const { token } = await signUp(context);
  const other = await signUp(context);
  const { body: created } = await context.request('/api/subscriptions', {
    method: 'POST', token, body: NETFLIX,
  });

  const response = await context.request(`/api/subscriptions/${created.id}`, {
    method: 'PATCH',
    token,
    body: { id: 'cits', userId: 'svešs', user_id: 'svešs', amount: 1 },
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.id, created.id);

  // Pie otra lietotāja abonements nepārceļas.
  const { body: otherList } = await context.request('/api/subscriptions', { token: other.token });
  assert.deepEqual(otherList.items, []);
});

test('dzēšana atdod 204, un otrreiz tā paša nav', async () => {
  const { token } = await signUp(context);
  const { body: created } = await context.request('/api/subscriptions', {
    method: 'POST', token, body: NETFLIX,
  });

  const removed = await context.request(`/api/subscriptions/${created.id}`, {
    method: 'DELETE', token,
  });
  assert.equal(removed.status, 204);
  assert.equal(removed.body, null);

  const again = await context.request(`/api/subscriptions/${created.id}`, {
    method: 'DELETE', token,
  });
  assert.equal(again.status, 404);
  assert.equal(again.body.error.code, 'SUB-404');
});

test('svešs abonements nav ne redzams, ne labojams, ne dzēšams', async () => {
  // Galvenā atšķirība no testa servera: tur abonementu saraksts bija viens
  // kopīgs, un jebkurš marķieris rādīja visus.
  const owner = await signUp(context);
  const stranger = await signUp(context);

  const { body: created } = await context.request('/api/subscriptions', {
    method: 'POST', token: owner.token, body: NETFLIX,
  });

  const list = await context.request('/api/subscriptions', { token: stranger.token });
  assert.deepEqual(list.body.items, []);

  for (const [method, body] of [['GET'], ['PATCH', { amount: 1 }], ['DELETE']]) {
    const response = await context.request(`/api/subscriptions/${created.id}`, {
      method, token: stranger.token, body,
    });
    // 404, nevis 403: citādi pēc atbildes varētu pārbaudīt, kuri
    // identifikatori sistēmā vispār pastāv.
    assert.equal(response.status, 404, method);
    assert.equal(response.body.error.code, 'SUB-404', method);
  }

  const still = await context.request(`/api/subscriptions/${created.id}`, { token: owner.token });
  assert.equal(still.status, 200);
  assert.equal(still.body.amount, 13.99);
});

test('nederīgs identifikators ceļā atdod 404, nevis servera kļūdu', async () => {
  const { token } = await signUp(context);
  const response = await context.request('/api/subscriptions/abc', { token });
  assert.equal(response.status, 404);
  assert.equal(response.body.error.code, 'SUB-404');
});

test('katalogs atdod pakalpojumus ar plāniem', async () => {
  const { token } = await signUp(context);
  const response = await context.request('/api/catalog', { token });

  assert.equal(response.status, 200);
  assert.equal(response.body.items.length, 9);

  const spotify = response.body.items.find((item) => item.id === 'spotify');
  assert.equal(spotify.name, 'Spotify');
  assert.equal(spotify.category, 'Music');
  assert.equal(spotify.color, '#1DB954');
  assert.equal(spotify.cancelUrl, 'https://www.spotify.com/account/subscription/');
  assert.deepEqual(spotify.plans, [
    { label: 'Student', amount: 7.99, cycle: 'monthly' },
    { label: 'Premium', amount: 10.99, cycle: 'monthly' },
    { label: 'Family', amount: 17.99, cycle: 'monthly' },
  ]);
});

test('katalogs un abonementi bez marķiera neatveras', async () => {
  for (const path of ['/api/catalog', '/api/subscriptions']) {
    const response = await context.request(path);
    assert.equal(response.status, 401, path);
    assert.equal(response.body.error.code, 'AUTH-01', path);
  }
});

test('veselības pārbaude strādā bez marķiera', async () => {
  const response = await context.request('/api/health');
  assert.equal(response.status, 200);
  // `push` pasaka, vai šajā vidē ir VAPID atslēgas. Testos tās ir izdomātas.
  assert.deepEqual(response.body, { status: 'ok', database: 'ok', push: true });
});
