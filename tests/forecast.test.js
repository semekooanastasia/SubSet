import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FORECAST_MONTHS, chargeDatesInMonth, chargesInMonth, forecast, monthDetail,
} from '../lib/domain/forecast.js';

// Fiksēts "šodien", lai testi nelūztu, mainoties mēnesim.
const TODAY = new Date(2026, 11, 16); // 2026-12-16

function sub(overrides = {}) {
  return {
    id: 'a', name: 'Spotify Premium', catalogId: 'spotify', category: 'Music',
    amount: 7.99, cycle: 'monthly', nextPayment: '2026-12-18',
    trialUntil: null, amountAfterTrial: null,
    ...overrides,
  };
}

test('mēneša abonements tiek ieturēts katru mēnesi', () => {
  const list = forecast([sub()], TODAY);
  assert.equal(list.length, FORECAST_MONTHS);
  assert.deepEqual(list.map((item) => item.total), [7.99, 7.99, 7.99, 7.99, 7.99, 7.99]);
});

test('gada abonements parādās tikai savā mēnesī', () => {
  const yearly = sub({ id: 'y', cycle: 'yearly', amount: 99, nextPayment: '2027-02-10' });
  const list = forecast([yearly], TODAY);
  assert.deepEqual(list.map((item) => item.total), [0, 0, 99, 0, 0, 0]);
});

test('izmēģinājuma laikā summa ir nulle, pēc tam — pilnā cena', () => {
  const trial = sub({
    id: 't', amount: 0, trialUntil: '2026-12-21', amountAfterTrial: 12.99,
    nextPayment: '2026-12-21',
  });
  const list = forecast([trial], TODAY);
  assert.equal(list[0].total, 0);
  assert.equal(list[1].total, 12.99);
});

test('chargeDatesInMonth atdod katru norakstījumu ar datumu', () => {
  const dates = chargeDatesInMonth(sub(), 2027, 0, TODAY);
  assert.deepEqual(dates, [{ iso: '2027-01-18', amount: 7.99 }]);
  assert.equal(chargesInMonth(sub(), 2027, 0, TODAY), 7.99);
});

test('monthDetail saliek norakstījumus pa datumiem', () => {
  const detail = monthDetail([
    sub({ id: 'late', name: 'YouTube Premium', nextPayment: '2026-12-30', amount: 11.99 }),
    sub({ id: 'early', name: 'MyFitness gym', nextPayment: '2026-12-09', amount: 29 }),
  ], 0, TODAY);
  assert.deepEqual(detail.charges.map((item) => item.subscriptionId), ['early', 'late']);
  assert.equal(detail.total, 40.99);
  assert.equal(detail.label, 'December');
});

test('pirmajam mēnesim nav ar ko salīdzināt', () => {
  const detail = monthDetail([sub()], 0, TODAY);
  assert.equal(detail.previousTotal, null);
  assert.equal(detail.previousLabel, null);
  assert.deepEqual(detail.diffs, []);
});

test('izmēģinājuma beigas parādās kā starpība pret iepriekšējo mēnesi', () => {
  const trial = sub({
    id: 't', name: 'Duolingo Super', amount: 0,
    trialUntil: '2026-12-21', amountAfterTrial: 12.99, nextPayment: '2026-12-21',
  });
  const detail = monthDetail([trial], 1, TODAY);
  assert.equal(detail.previousLabel, 'December');
  assert.equal(detail.previousTotal, 0);
  assert.equal(detail.diffs.length, 1);
  assert.deepEqual(
    { was: detail.diffs[0].was, now: detail.diffs[0].now, delta: detail.diffs[0].delta },
    { was: 0, now: 12.99, delta: 12.99 },
  );
});

test('nemainīgs mēnesis neatstāj nevienu starpību', () => {
  const detail = monthDetail([sub()], 2, TODAY);
  assert.deepEqual(detail.diffs, []);
  assert.equal(detail.total, detail.previousTotal);
});
