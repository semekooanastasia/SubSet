import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_LENGTH, passwordChecks, passwordOk, passwordProblem,
} from '../lib/domain/password.js';

const ok = (value) => Object.fromEntries(passwordChecks(value).map((c) => [c.id, c.ok]));

test('tukša parole neizpilda nevienu prasību', () => {
  assert.deepEqual(ok(''), { length: false, digit: false, common: false });
});

test('prasības tiek vērtētas atsevišķi, kā maketā', () => {
  // "Subset2" — par īsu, bet cipars ir un sarakstā tās nav.
  assert.deepEqual(ok('Subset2'), { length: false, digit: true, common: true });
});

test('bieži lietota parole tiek atpazīta neatkarīgi no reģistra', () => {
  assert.equal(ok('Password123').common, false);
  assert.equal(passwordOk('password123'), false);
});

test('derīga parole izpilda visas prasības', () => {
  const value = 'Zilais-Kaķis7';
  assert.equal(value.length >= MIN_LENGTH, true);
  assert.equal(passwordOk(value), true);
});

test('jaunā parole nedrīkst sakrist ar veco', () => {
  const value = 'Zilais-Kaķis7';
  assert.equal(
    passwordProblem({ current: value, next: value }),
    'The new password must differ from the current one.',
  );
});

test('bez vecās paroles nevar mainīt, bet var uzlikt pirmo reizi', () => {
  const fields = { current: '', next: 'Zilais-Kaķis7' };
  assert.equal(passwordProblem(fields), 'Enter your current password.');
  assert.equal(passwordProblem(fields, { needsCurrent: false }), null);
});
