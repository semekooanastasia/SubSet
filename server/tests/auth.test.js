import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPasswordReset } from '../db/users.js';
import { signUp, useServer } from './helpers.js';

const context = useServer();

test('reģistrācija atdod marķieri un profilu ar vārdu', async () => {
  const { response, email } = await signUp(context, { name: 'Anastasija' });
  assert.equal(response.status, 201);
  assert.equal(typeof response.body.token, 'string');
  assert.deepEqual(response.body.user, { email, name: 'Anastasija', hasPassword: true });
});

test('marķieris nav izrēķināms no e-pasta', async () => {
  // Testa serverī marķieris bija base64 no adreses, tātad to varēja salikt
  // pats jebkurš. Šeit tas ir nejaušs, un adreses tajā nav.
  const { response, email } = await signUp(context);
  const guess = Buffer.from(email).toString('base64url');
  assert.ok(!response.body.token.includes(guess));
  assert.ok(!response.body.token.includes(email));
});

test('parole datubāzē netiek glabāta atklātā tekstā', async () => {
  const { email, password } = await signUp(context);
  const { rows } = await context.pool.query('select password_hash from users where email = $1', [email]);
  assert.ok(!rows[0].password_hash.includes(password));
  assert.match(rows[0].password_hash, /^scrypt\$/);
});

test('sesijas marķieris datubāzē glabājas tikai kā jaucējsumma', async () => {
  const { token } = await signUp(context);
  const { rows } = await context.pool.query('select token_hash from sessions');
  assert.ok(rows.length > 0);
  assert.ok(rows.every((row) => row.token_hash !== token));
});

test('reģistrācija ar aizņemtu e-pastu atdod AUTH-05', async () => {
  const { email } = await signUp(context);
  const response = await context.request('/api/auth/register', {
    method: 'POST',
    body: { email, name: 'Otrs', password: 'parole12345' },
  });
  assert.equal(response.status, 409);
  assert.equal(response.body.error.code, 'AUTH-05');
});

test('reģistrācija bez vārda un ar vāju paroli', async () => {
  const weak = await context.request('/api/auth/register', {
    method: 'POST',
    body: { email: 'vajs@piemers.lv', name: 'Anna', password: 'isa1' },
  });
  assert.equal(weak.status, 422);
  assert.equal(weak.body.error.code, 'VALID-02');

  const noName = await context.request('/api/auth/register', {
    method: 'POST',
    body: { email: 'bezvarda@piemers.lv', name: '  ', password: 'parole12345' },
  });
  assert.equal(noName.status, 422);
  assert.equal(noName.body.error.code, 'VALID-01');
});

test('nederīgs e-pasts atdod AUTH-02', async () => {
  for (const path of ['/api/auth/check', '/api/auth/login', '/api/auth/reset/request']) {
    const response = await context.request(path, { method: 'POST', body: { email: 'bez-suna' } });
    assert.equal(response.body.error.code, 'AUTH-02', path);
    assert.equal(response.status, 400, path);
  }
});

test('check pasaka, vai konts jau ir', async () => {
  const { email } = await signUp(context);
  const known = await context.request('/api/auth/check', { method: 'POST', body: { email } });
  assert.deepEqual(known.body, { exists: true });

  const unknown = await context.request('/api/auth/check', {
    method: 'POST',
    body: { email: 'nav@piemers.lv' },
  });
  assert.deepEqual(unknown.body, { exists: false });
});

test('ieeja ar pareizu un nepareizu paroli', async () => {
  const { email, password } = await signUp(context);

  const ok = await context.request('/api/auth/login', { method: 'POST', body: { email, password } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.email, email);

  const wrong = await context.request('/api/auth/login', {
    method: 'POST',
    body: { email, password: 'parole54321' },
  });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.error.code, 'AUTH-04');

  const missing = await context.request('/api/auth/login', {
    method: 'POST',
    body: { email: 'nav@piemers.lv', password: 'parole12345' },
  });
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error.code, 'AUTH-06');
});

test('e-pasta lielie burti nerada otru kontu', async () => {
  const { email, password } = await signUp(context);
  const response = await context.request('/api/auth/login', {
    method: 'POST',
    body: { email: email.toUpperCase(), password },
  });
  assert.equal(response.status, 200);
});

test('bez marķiera un ar izdomātu marķieri — AUTH-01', async () => {
  const none = await context.request('/api/subscriptions');
  assert.equal(none.status, 401);
  assert.equal(none.body.error.code, 'AUTH-01');

  const fake = await context.request('/api/subscriptions', { token: 'mock-token-izdomats' });
  assert.equal(fake.status, 401);
  assert.equal(fake.body.error.code, 'AUTH-01');
});

test('izeja anulē marķieri serverī', async () => {
  const { token } = await signUp(context);
  assert.equal((await context.request('/api/subscriptions', { token })).status, 200);

  const out = await context.request('/api/auth/logout', { method: 'POST', token });
  assert.equal(out.status, 204);
  assert.equal((await context.request('/api/subscriptions', { token })).status, 401);
});

test('paroles maiņa: nepareiza vecā, vāja jaunā, tā pati jaunā', async () => {
  const { token, password } = await signUp(context);

  const wrong = await context.request('/api/auth/password', {
    method: 'PATCH', token, body: { current: 'parole54321', next: 'jaunaparole1' },
  });
  assert.equal(wrong.status, 403);
  assert.equal(wrong.body.error.code, 'AUTH-03');

  const weak = await context.request('/api/auth/password', {
    method: 'PATCH', token, body: { current: password, next: 'isa1' },
  });
  assert.equal(weak.status, 422);
  assert.equal(weak.body.error.code, 'VALID-02');

  const same = await context.request('/api/auth/password', {
    method: 'PATCH', token, body: { current: password, next: password },
  });
  assert.equal(same.status, 422);
  assert.equal(same.body.error.code, 'VALID-03');
});

test('pēc paroles maiņas strādā jaunā parole un paliek pašreizējā sesija', async () => {
  const { email, password, token } = await signUp(context);
  // Otra ierīce ar savu marķieri.
  const second = await context.request('/api/auth/login', { method: 'POST', body: { email, password } });

  const changed = await context.request('/api/auth/password', {
    method: 'PATCH', token, body: { current: password, next: 'jaunaparole1' },
  });
  assert.equal(changed.status, 200);
  assert.deepEqual(changed.body, { user: { email, name: 'Testa Lietotājs', hasPassword: true } });

  // Lietotne pēc maiņas turpina ar to pašu marķieri — tas paliek derīgs.
  assert.equal((await context.request('/api/subscriptions', { token })).status, 200);
  // Citas ierīces tiek izmestas: nozagta parole citur vairs nedod piekļuvi.
  assert.equal((await context.request('/api/subscriptions', { token: second.body.token })).status, 401);

  const old = await context.request('/api/auth/login', { method: 'POST', body: { email, password } });
  assert.equal(old.status, 401);
  const now = await context.request('/api/auth/login', {
    method: 'POST', body: { email, password: 'jaunaparole1' },
  });
  assert.equal(now.status, 200);
});

test('atjaunošanas pieprasījums atbild vienādi zināmam un nezināmam e-pastam', async () => {
  const { email } = await signUp(context);
  const known = await context.request('/api/auth/reset/request', { method: 'POST', body: { email } });
  const unknown = await context.request('/api/auth/reset/request', {
    method: 'POST', body: { email: 'nav@piemers.lv' },
  });

  assert.deepEqual(known.body, { sent: true, expiresInMinutes: 30 });
  assert.deepEqual(unknown.body, known.body);
  // Saite atbildē neatgriežas: citādi svešu kontu pārņemtu ikviens, kas zina adresi.
  assert.equal(known.body.devLink, undefined);
});

test('atjaunošanas marķieris der vienu reizi un izmet vecās sesijas', async () => {
  const { email, token: oldSession } = await signUp(context);
  await context.request('/api/auth/reset/request', { method: 'POST', body: { email } });

  const { rows } = await context.pool.query(
    `select password_resets.user_id
       from password_resets join users on users.id = password_resets.user_id
      where users.email = $1`,
    [email],
  );
  assert.equal(rows.length, 1, 'pieprasījums izveido marķieri');

  // Vēstules šajā darbā nav, un bāzē glabājas tikai marķiera jaucējsumma,
  // tāpēc pašu marķieri testā izsniedz tā pati funkcija, ko sauc serveris.
  const token = await createPasswordReset(context.pool, rows[0].user_id, 30);

  const weak = await context.request('/api/auth/reset/confirm', {
    method: 'POST', body: { token, password: 'isa1' },
  });
  assert.equal(weak.status, 422);
  assert.equal(weak.body.error.code, 'VALID-02');

  const done = await context.request('/api/auth/reset/confirm', {
    method: 'POST', body: { token, password: 'jaunaparole1' },
  });
  assert.equal(done.status, 200);
  assert.equal(done.body.user.email, email);
  assert.equal(typeof done.body.token, 'string');

  // Otrreiz tā pati saite vairs nestrādā.
  const again = await context.request('/api/auth/reset/confirm', {
    method: 'POST', body: { token, password: 'velvienaparole1' },
  });
  assert.equal(again.status, 410);
  assert.equal(again.body.error.code, 'AUTH-07');

  // Paroli atjauno tad, kad to vairs nezina vai tā ir nozagta: vecās sesijas
  // tiek izmestas, bet tikko izsniegtā strādā.
  assert.equal((await context.request('/api/subscriptions', { token: oldSession })).status, 401);
  assert.equal((await context.request('/api/subscriptions', { token: done.body.token })).status, 200);
});

test('beidzies atjaunošanas marķieris neder', async () => {
  const { email } = await signUp(context);
  const { rows } = await context.pool.query('select id from users where email = $1', [email]);
  const token = await createPasswordReset(context.pool, rows[0].id, -1);

  const response = await context.request('/api/auth/reset/confirm', {
    method: 'POST', body: { token, password: 'jaunaparole1' },
  });
  assert.equal(response.status, 410);
  assert.equal(response.body.error.code, 'AUTH-07');
});

test('nederīgs JSON ķermenī atdod VALID-02', async () => {
  const response = await fetch(`${context.baseUrl}/api/auth/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{ nav json',
  });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, 'VALID-02');
});

test('nezināms ceļš atdod HTTP-404', async () => {
  const response = await context.request('/api/nav-taada');
  assert.equal(response.status, 404);
  assert.equal(response.body.error.code, 'HTTP-404');
});
