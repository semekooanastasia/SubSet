import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

// Pārlūka API atdarinājums: moduli interesē tikai `Notification`.
const shown = [];

function fakeBrowser(permission = 'granted') {
  class FakeNotification {
    constructor(title, options) {
      shown.push({ title, body: options?.body });
    }

    static permission = permission;
  }
  globalThis.window = { Notification: FakeNotification };
  globalThis.Notification = FakeNotification;
}

beforeEach(() => {
  shown.length = 0;
  fakeBrowser('granted');
});

afterEach(() => {
  delete globalThis.window;
  delete globalThis.Notification;
});

const { scheduleNotifications, clearScheduled, localRemindersNeeded } = await import('../lib/notifications.js');

function isoInDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function sub(overrides = {}) {
  return {
    id: 'sub-1',
    name: 'Spotify Premium',
    amount: 7.99,
    cycle: 'monthly',
    nextPayment: isoInDays(2),
    trialUntil: null,
    amountAfterTrial: null,
    ...overrides,
  };
}

const ON = { notificationsEnabled: true, reminderDays: 2 };

test('izslēgti paziņojumi neko neplāno un nerāda', () => {
  scheduleNotifications([sub()], { notificationsEnabled: false, reminderDays: 2 }, {}, () => {});
  assert.equal(shown.length, 0);
  clearScheduled();
});

test('bez atļaujas nekas netiek rādīts', () => {
  fakeBrowser('denied');
  scheduleNotifications([sub()], ON, {}, () => {});
  assert.equal(shown.length, 0);
  clearScheduled();
});

test('nokavēts atgādinājums tiek parādīts uzreiz', () => {
  // Maksājums pēc 2 dienām, atgādinājums 2 dienas iepriekš — brīdis jau pagājis.
  const marked = [];
  scheduleNotifications([sub()], ON, {}, (key) => marked.push(key));
  assert.equal(shown.length, 1);
  assert.equal(shown[0].title, 'In 2 days: Spotify Premium 7,99€');
  assert.match(shown[0].body, /will be charged for Spotify Premium/);
  assert.deepEqual(marked, [`sub-1:${isoInDays(2)}`]);
  clearScheduled();
});

test('paziņojums uzdod jautājumu, nevis tikai nosauc summu', () => {
  scheduleNotifications([sub()], ON, {}, () => {});
  assert.match(shown[0].body, /Are you still using this service\?/);
  clearScheduled();
});

test('jau nosūtīts atgādinājums netiek atkārtots', () => {
  const key = `sub-1:${isoInDays(2)}`;
  scheduleNotifications([sub()], ON, { [key]: true }, () => {});
  assert.equal(shown.length, 0);
  clearScheduled();
});

test('tāls maksājums netiek rādīts uzreiz', () => {
  scheduleNotifications([sub({ nextPayment: isoInDays(30) })], ON, {}, () => {});
  assert.equal(shown.length, 0);
  clearScheduled();
});

test('izmēģinājuma beigas brīdina par summu, kas sāksies', () => {
  const trial = sub({ amount: 0, trialUntil: isoInDays(2), amountAfterTrial: 12.99 });
  const marked = [];
  scheduleNotifications([trial], ON, {}, (key) => marked.push(key));
  assert.equal(shown.length, 1);
  assert.equal(shown[0].title, 'Free trial ends in 2 days: Spotify Premium');
  assert.match(shown[0].body, /12,99€/);
  assert.deepEqual(marked, [`sub-1:trial:${isoInDays(2)}`]);
  clearScheduled();
});

// ---------- Lokālais taimeris pret push ----------

test('lokālais atgādinājums vajadzīgs, kad push nestrādā', () => {
  assert.equal(localRemindersNeeded({ notificationsEnabled: true }, false), true);
});

test('push pārņem: lokālais taimeris apklust', () => {
  // Bez šī cilvēks ar atvērtu cilni saņemtu divus vienādus paziņojumus par
  // vienu maksājumu — vienu no servera, otru no taimera.
  assert.equal(localRemindersNeeded({ notificationsEnabled: true }, true), false);
});

test('izslēgti paziņojumi paliek izslēgti arī ar push', () => {
  assert.equal(localRemindersNeeded({ notificationsEnabled: false }, true), false);
  assert.equal(localRemindersNeeded({ notificationsEnabled: false }, false), false);
});
