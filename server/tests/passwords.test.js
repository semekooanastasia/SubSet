import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
  COMMON_PASSWORDS,
  MIN_LENGTH,
  hashPassword,
  passwordOk,
  verifyPassword,
} from '../lib/passwords.js';

test('jaucējsumma nesatur pašu paroli', async () => {
  const hash = await hashPassword('parole12345');
  assert.ok(!hash.includes('parole12345'));
  assert.match(hash, /^scrypt\$\d+\$\d+\$\d+\$/);
});

test('divas vienādas paroles dod dažādas jaucējsummas', async () => {
  // Sāls ir nejauša, tāpēc pēc vienādām jaucējsummām nevar saprast,
  // ka diviem lietotājiem ir viena parole.
  const [first, second] = await Promise.all([
    hashPassword('parole12345'),
    hashPassword('parole12345'),
  ]);
  assert.notEqual(first, second);
});

test('pareiza parole tiek atpazīta, nepareiza — nē', async () => {
  const hash = await hashPassword('parole12345');
  assert.equal(await verifyPassword('parole12345', hash), true);
  assert.equal(await verifyPassword('parole12346', hash), false);
  assert.equal(await verifyPassword('', hash), false);
});

test('bojāta jaucējsumma neielaiž iekšā', async () => {
  for (const stored of ['', null, 'parole12345', 'scrypt$1$2$3', 'bcrypt$a$b$c$d$e']) {
    assert.equal(await verifyPassword('parole12345', stored), false);
  }
});

test('paroles prasības: garums, cipars, ne no biežāko saraksta', () => {
  assert.equal(passwordOk('parole12345'), true);
  assert.equal(passwordOk('parole1'), false, 'par īsu');
  assert.equal(passwordOk('parolesparole'), false, 'bez cipara');
  assert.equal(passwordOk('password123'), false, 'pārāk bieža');
  assert.equal(passwordOk('PASSWORD123'), false, 'bieža arī ar lielajiem burtiem');
  assert.equal(passwordOk(''), false);
});

test('servera prasības sakrīt ar lietotnes prasībām', async () => {
  // Saraksts ir uzrakstīts divreiz ar nolūku (serveris jāspēj izvietot bez
  // lietotnes failiem), tāpēc tieši šeit var atšķirties nemanot: lietotne
  // atļautu paroli, ko serveris atraida, un lietotājs nesaprastu, kāpēc.
  const source = await readFile(new URL('../../lib/domain/password.js', import.meta.url), 'utf8');
  const listed = [...source.matchAll(/'([^']+)'/g)]
    .map((match) => match[1])
    .filter((value) => COMMON_PASSWORDS.includes(value));

  assert.deepEqual(
    new Set(listed),
    new Set(COMMON_PASSWORDS),
    'lib/domain/password.js un server/lib/passwords.js saraksti atšķiras',
  );
  assert.match(source, new RegExp(`MIN_LENGTH = ${MIN_LENGTH}\\b`));
});
