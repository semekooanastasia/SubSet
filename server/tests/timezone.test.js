import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isValidTimeZone, localDateISO, safeTimeZone, shiftDays, zonedInstant,
} from '../lib/timezone.js';

test('derīgas un nederīgas joslas', () => {
  assert.equal(isValidTimeZone('Europe/Riga'), true);
  assert.equal(isValidTimeZone('America/New_York'), true);
  assert.equal(isValidTimeZone('Izdomāta/Josla'), false);
  assert.equal(isValidTimeZone(''), false);
  assert.equal(isValidTimeZone(undefined), false);
  // Nederīga josla nav iemesls pazaudēt paziņojumu.
  assert.equal(safeTimeZone('Izdomāta/Josla'), 'Europe/Riga');
  assert.equal(safeTimeZone('Asia/Tokyo'), 'Asia/Tokyo');
});

test('pulksten 9 Rīgā ziemā ir 07:00 UTC, vasarā 06:00', () => {
  // Rīgā ziemā UTC+2, vasarā UTC+3. Ja serveris to neņemtu vērā, vasarā
  // paziņojums atnāktu stundu par vēlu.
  assert.equal(zonedInstant('2027-01-15', 9, 'Europe/Riga').toISOString(), '2027-01-15T07:00:00.000Z');
  assert.equal(zonedInstant('2027-07-15', 9, 'Europe/Riga').toISOString(), '2027-07-15T06:00:00.000Z');
});

test('pulksteņa pārlikšanas dienā brīdis joprojām ir pareizs', () => {
  // 2027. gadā Eiropā pulksteni pārliek 28. martā un 31. oktobrī.
  assert.equal(zonedInstant('2027-03-28', 9, 'Europe/Riga').toISOString(), '2027-03-28T06:00:00.000Z');
  assert.equal(zonedInstant('2027-03-27', 9, 'Europe/Riga').toISOString(), '2027-03-27T07:00:00.000Z');
  assert.equal(zonedInstant('2027-10-31', 9, 'Europe/Riga').toISOString(), '2027-10-31T07:00:00.000Z');
  assert.equal(zonedInstant('2027-10-30', 9, 'Europe/Riga').toISOString(), '2027-10-30T06:00:00.000Z');
});

test('citas joslas, arī tās ar pusstundu', () => {
  assert.equal(zonedInstant('2027-01-15', 9, 'Asia/Tokyo').toISOString(), '2027-01-15T00:00:00.000Z');
  // Indijā nobīde ir +5:30 — pusstundas nobīde ir īsts gadījums, ne tikai teorija.
  assert.equal(zonedInstant('2027-01-15', 9, 'Asia/Kolkata').toISOString(), '2027-01-15T03:30:00.000Z');
  assert.equal(zonedInstant('2027-01-15', 9, 'UTC').toISOString(), '2027-01-15T09:00:00.000Z');
});

test('vietējais datums var atšķirties no servera datuma', () => {
  // 23:30 UTC: Rīgā jau ir nākamā diena, Ņujorkā vēl iepriekšējā.
  const instant = new Date('2027-01-15T23:30:00Z');
  assert.equal(localDateISO('Europe/Riga', instant), '2027-01-16');
  assert.equal(localDateISO('America/New_York', instant), '2027-01-15');
  assert.equal(localDateISO('UTC', instant), '2027-01-15');
});

test('datuma pārbīde pa dienām, arī pāri mēnešiem un gadiem', () => {
  assert.equal(shiftDays('2027-03-15', -2), '2027-03-13');
  assert.equal(shiftDays('2027-03-01', -2), '2027-02-27');
  assert.equal(shiftDays('2027-01-01', -1), '2026-12-31');
  assert.equal(shiftDays('2028-03-01', -1), '2028-02-29', 'garais gads');
  assert.equal(shiftDays('2027-03-15', -7), '2027-03-08');
});
