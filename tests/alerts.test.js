import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertsFor, liveAlerts, HORIZON_DAYS } from '../lib/domain/alerts.js';

function isoInDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function sub(overrides = {}) {
  return {
    id: 'a', name: 'Spotify Premium', amount: 7.99, cycle: 'monthly',
    nextPayment: isoInDays(2), trialUntil: null, amountAfterTrial: null,
    ...overrides,
  };
}

const ON = { notificationsEnabled: true, reminderDays: 2 };

test('tuvākais maksājums ir saraksta sākumā', () => {
  const list = alertsFor([
    sub({ id: 'far', nextPayment: isoInDays(20) }),
    sub({ id: 'near', nextPayment: isoInDays(3) }),
  ]);
  assert.deepEqual(list.map((a) => a.subscriptionId), ['near', 'far']);
});

test('tālāk par horizontu nekas netiek rādīts', () => {
  const list = alertsFor([sub({ nextPayment: isoInDays(HORIZON_DAYS + 5) })]);
  assert.equal(list.length, 0);
});

test('izmēģinājums dod brīdinājumu par beigām, nevis par maksājumu', () => {
  const [alert] = alertsFor([sub({
    amount: 0, trialUntil: isoInDays(3), amountAfterTrial: 12.99, nextPayment: isoInDays(4),
  })]);
  assert.equal(alert.kind, 'trial');
  assert.match(alert.title, /Free trial ends in 3 days/);
  assert.match(alert.body, /12,99€/);
});

test('paziņojuma teksts uzdod jautājumu par pakalpojumu', () => {
  const [alert] = alertsFor([sub()]);
  assert.match(alert.body, /will be charged for Spotify Premium/);
  assert.match(alert.body, /Are you still using this service\?/);
});

test('ar izslēgtiem atgādinājumiem jaunu paziņojumu nav', () => {
  const list = alertsFor([sub()]);
  assert.equal(liveAlerts(list, { notificationsEnabled: false, reminderDays: 2 }).length, 0);
});

test('jauns ir tikai tas, kura atgādinājuma brīdis pienācis', () => {
  const list = alertsFor([
    sub({ id: 'soon', nextPayment: isoInDays(2) }),
    sub({ id: 'later', nextPayment: isoInDays(10) }),
  ]);
  assert.deepEqual(liveAlerts(list, ON).map((a) => a.subscriptionId), ['soon']);
});

test('aizvērts paziņojums vairs nav jauns', () => {
  const list = alertsFor([sub()]);
  const [first] = list;
  assert.equal(liveAlerts(list, ON, { [first.id]: true }).length, 0);
});
