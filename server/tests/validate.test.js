import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { CATEGORIES } from '../lib/categories.js';
import { normalizeEmail, pickFields, requireEmail, validateSubscription } from '../lib/validate.js';

test('e-pasts tiek saīsināts un pārvērsts mazajos burtos', () => {
  assert.equal(normalizeEmail('  Anna@Piemers.LV '), 'anna@piemers.lv');
  assert.equal(normalizeEmail(undefined), '');
});

test('e-pasts bez suņa tiek atraidīts ar AUTH-02', () => {
  assert.throws(() => requireEmail('anna'), (error) => error.code === 'AUTH-02');
  assert.equal(requireEmail('anna@piemers.lv'), 'anna@piemers.lv');
});

test('tiek paņemti tikai līgumā aprakstītie lauki', () => {
  // Testa serveris pielēja visu ķermeni virsū ierakstam; tā varēja pārrakstīt
  // arī `userId` un piešķirt abonementu citam kontam.
  const picked = pickFields({ name: 'Netflix', userId: 'svešs', id: 'cits' });
  assert.deepEqual(picked, { name: 'Netflix' });
});

test('obligātie lauki: nosaukums, summa, nākamais maksājums', () => {
  const base = { name: 'Netflix', amount: 13.99, nextPayment: '2027-01-15' };
  assert.doesNotThrow(() => validateSubscription(base));

  for (const missing of ['name', 'amount', 'nextPayment']) {
    const input = { ...base, [missing]: undefined };
    assert.throws(() => validateSubscription(input), (error) => error.code === 'VALID-01', missing);
  }
});

test('summa nulle ir derīga, negatīva — nav', () => {
  // Izmēģinājuma periodā summa ir 0, un tāds abonements jāspēj saglabāt.
  const base = { name: 'Duolingo', nextPayment: '2027-01-15' };
  assert.equal(validateSubscription({ ...base, amount: 0 }).amount, 0);
  assert.throws(
    () => validateSubscription({ ...base, amount: -1 }),
    (error) => error.code === 'VALID-01',
  );
});

test('datums, kura nav, netiek pieņemts', () => {
  const base = { name: 'Netflix', amount: 10 };
  assert.throws(
    () => validateSubscription({ ...base, nextPayment: '2027-02-31' }),
    (error) => error.code === 'VALID-01',
  );
  assert.throws(
    () => validateSubscription({ ...base, nextPayment: '15.01.2027' }),
    (error) => error.code === 'VALID-01',
  );
});

test('nezināms cikls un kategorija krīt uz noklusējumu', () => {
  const value = validateSubscription({
    name: 'Netflix',
    amount: 10,
    nextPayment: '2027-01-15',
    cycle: 'weekly',
    category: 'Izdomāta',
  });
  assert.equal(value.cycle, 'monthly');
  assert.equal(value.category, 'Other');
});

test('daļējs atjauninājums neprasa to, kas netiek mainīts', () => {
  const value = validateSubscription({ amount: 19.99 }, { partial: true });
  assert.deepEqual(value, { amount: 19.99 });
});

test('servera kategorijas sakrīt ar lietotnes kategorijām', async () => {
  const source = await readFile(new URL('../../lib/domain/categories.js', import.meta.url), 'utf8');
  const listed = source.match(/export const CATEGORIES = \[(.*?)\]/s)[1]
    .match(/'([^']+)'/g)
    .map((value) => value.slice(1, -1));
  assert.deepEqual(listed, CATEGORIES);
});
