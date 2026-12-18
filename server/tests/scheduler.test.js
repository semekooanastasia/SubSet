import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dueAlerts, toPayload } from '../push/scheduler.js';

const NETFLIX = {
  id: 'f1e2d3c4-0000-4000-8000-000000000001',
  name: 'Netflix',
  amount: 13.99,
  cycle: 'monthly',
  category: 'Entertainment',
  nextPayment: '2027-03-15',
  trialUntil: null,
  amountAfterTrial: null,
};

const RIGA = 'Europe/Riga';

test('atgādinājums nenāk pirms laika un nāk tieši pulksten 9', () => {
  const base = { subscriptions: [NETFLIX], reminderDays: 2, timezone: RIGA };

  // 13. marts, 08:59 pēc Rīgas laika (06:59 UTC, ziemas laiks +2).
  assert.deepEqual(dueAlerts(base, new Date('2027-03-13T06:59:00Z')), []);
  // 09:00 pēc Rīgas laika.
  const due = dueAlerts(base, new Date('2027-03-13T07:00:00Z'));
  assert.equal(due.length, 1);
  assert.equal(due[0].id, `${NETFLIX.id}:2027-03-15`);
  assert.equal(due[0].days, 2, 'tieši 48 stundas pirms maksājuma');
});

test('teksts nāk no lietotnes domēna slāņa, nevis tiek rakstīts otrreiz', () => {
  const [alert] = dueAlerts(
    { subscriptions: [NETFLIX], reminderDays: 2, timezone: RIGA },
    new Date('2027-03-13T07:00:00Z'),
  );
  const payload = toPayload(alert);

  // Tehniskā uzdevuma prasība: tekstā ir pakalpojuma nosaukums un precīza summa.
  assert.ok(payload.title.includes('Netflix'));
  assert.ok(payload.title.includes('13,99€'));
  assert.ok(payload.body.includes('Netflix'));
  assert.ok(payload.body.includes('13,99€'));
  // Pieskaroties atveras tieši šis abonements.
  assert.equal(payload.url, `/abonements/${NETFLIX.id}`);
  assert.equal(payload.subscriptionId, NETFLIX.id);
  assert.equal(payload.kind, 'charge');
});

test('iestatījums maina brīdi: diena, trīs dienas, nedēļa', () => {
  const at = (days, now) => dueAlerts(
    { subscriptions: [NETFLIX], reminderDays: days, timezone: RIGA },
    new Date(now),
  ).length;

  assert.equal(at(1, '2027-03-14T06:59:00Z'), 0);
  assert.equal(at(1, '2027-03-14T07:00:00Z'), 1);
  assert.equal(at(3, '2027-03-12T07:00:00Z'), 1);
  assert.equal(at(7, '2027-03-08T07:00:00Z'), 1);
  // Nedēļu iepriekš ar iestatījumu "divas dienas" vēl neko nesūta.
  assert.equal(at(2, '2027-03-08T07:00:00Z'), 0);
});

test('laika josla izšķir, vai brīdis jau ir pienācis', () => {
  const now = new Date('2027-03-13T07:00:00Z'); // Rīgā 09:00, Ņujorkā 03:00

  const riga = dueAlerts({ subscriptions: [NETFLIX], reminderDays: 2, timezone: RIGA }, now);
  const newYork = dueAlerts(
    { subscriptions: [NETFLIX], reminderDays: 2, timezone: 'America/New_York' },
    now,
  );

  assert.equal(riga.length, 1);
  assert.equal(newYork.length, 0, 'Ņujorkā vēl ir nakts');

  // Ņujorkā 13. martā vēl ir ziemas laiks (UTC-5; pulksteni tur pārliek 14.
  // martā, nedēļu agrāk nekā Eiropā), tāpēc 09:00 tur ir 14:00 UTC.
  assert.equal(
    dueAlerts(
      { subscriptions: [NETFLIX], reminderDays: 2, timezone: 'America/New_York' },
      new Date('2027-03-13T13:59:00Z'),
    ).length,
    0,
  );
  assert.equal(
    dueAlerts(
      { subscriptions: [NETFLIX], reminderDays: 2, timezone: 'America/New_York' },
      new Date('2027-03-13T14:00:00Z'),
    ).length,
    1,
  );
});

test('izmēģinājuma beigas brīdina par summu, kas sāksies pēc tām', () => {
  const trial = {
    ...NETFLIX,
    id: 'f1e2d3c4-0000-4000-8000-000000000002',
    name: 'Duolingo Super',
    amount: 0,
    nextPayment: '2027-03-16',
    trialUntil: '2027-03-16',
    amountAfterTrial: 12.99,
  };
  const [alert] = dueAlerts(
    { subscriptions: [trial], reminderDays: 2, timezone: RIGA },
    new Date('2027-03-14T07:00:00Z'),
  );

  assert.equal(alert.kind, 'trial');
  // Nulle netiek rādīta: cilvēkam svarīgi, cik sāks ņemt, nevis cik ņem tagad.
  assert.ok(alert.body.includes('12,99€'));
  assert.ok(!alert.title.includes('0,00€'));
});

test('pagājis maksājums vairs netiek atgādināts', () => {
  // Maksājums bija 15. martā, šodien 20. marts. Nākamais maksājums jau ir
  // aprīlī, un par to vēl nav laiks.
  const due = dueAlerts(
    { subscriptions: [NETFLIX], reminderDays: 2, timezone: RIGA },
    new Date('2027-03-20T07:00:00Z'),
  );
  assert.deepEqual(due.map((alert) => alert.dueISO), []);
});

test('bez abonementiem nav ko sūtīt', () => {
  assert.deepEqual(dueAlerts({ subscriptions: [], reminderDays: 2, timezone: RIGA }), []);
});
