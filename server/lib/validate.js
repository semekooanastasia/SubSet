import { CATEGORIES } from './categories.js';
import { errors, fail } from './errors.js';

// E-pasts tiek glabāts ar mazajiem burtiem un bez atstarpēm: lietotājam
// "Anna@..." un "anna@..." ir viens un tas pats konts.
export function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

// Tā pati pārbaude, ko dara testa serveris: pietiek ar "@". Stingrāks raksts
// e-pasta formātam atraida derīgas adreses biežāk, nekā noķer nederīgas —
// vai adrese tiešām strādā, parāda tikai nosūtīta vēstule.
export function requireEmail(value) {
  const email = normalizeEmail(value);
  if (!email.includes('@')) throw errors.invalidEmail();
  return email;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// Datums līgumā ir teksts "YYYY-MM-DD". Pārbaudīts tiek arī pats datums, ne
// tikai forma: "2026-02-31" atbilst rakstam, bet tāda datuma nav.
function isValidDate(value) {
  if (!ISO_DATE.test(String(value))) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Lauki, ko drīkst uzdot klients. Saraksts ir balts ar nolūku: testa serveris
// vienkārši pielēja visu ķermeni virsū ierakstam, un tā varēja pārrakstīt arī
// `user_id` un piešķirt abonementu citam kontam.
const FIELDS = [
  'catalogId', 'name', 'planLabel', 'amount', 'cycle',
  'category', 'nextPayment', 'trialUntil', 'amountAfterTrial',
];

export function pickFields(body) {
  const picked = {};
  for (const field of FIELDS) {
    if (Object.hasOwn(body ?? {}, field)) picked[field] = body[field];
  }
  return picked;
}

// Abonementa lauku pārbaude. `partial` ir PATCH gadījumam: tur netrūkstošos
// laukus pārbauda, bet neesošos neprasa.
export function validateSubscription(input, { partial = false } = {}) {
  const invalid = (message) => fail(422, 'VALID-01', message);
  const value = {};

  if (!partial || input.name !== undefined) {
    const name = String(input.name ?? '').trim();
    if (!name) throw invalid('Name is required.');
    value.name = name;
  }

  if (!partial || input.amount !== undefined) {
    const amount = Number(input.amount);
    if (input.amount === undefined || input.amount === null || input.amount === '' || Number.isNaN(amount)) {
      throw invalid('Amount is required.');
    }
    if (amount < 0) throw invalid('Amount cannot be negative.');
    value.amount = amount;
  }

  if (!partial || input.nextPayment !== undefined) {
    if (!isValidDate(input.nextPayment)) throw invalid('Next payment date is required.');
    value.nextPayment = input.nextPayment;
  }

  if (input.cycle !== undefined) {
    value.cycle = input.cycle === 'yearly' ? 'yearly' : 'monthly';
  } else if (!partial) {
    value.cycle = 'monthly';
  }

  if (input.category !== undefined) {
    // Nezināma kategorija kļūst par "Other": lietotne krāsu un ikonu meklē pēc
    // nosaukuma (`lib/domain/categories.js`), un svešai tādas nav.
    value.category = CATEGORIES.includes(input.category) ? input.category : 'Other';
  } else if (!partial) {
    value.category = 'Other';
  }

  if (input.planLabel !== undefined) {
    value.planLabel = String(input.planLabel ?? '').trim();
  } else if (!partial) {
    value.planLabel = '';
  }

  if (input.catalogId !== undefined) {
    value.catalogId = input.catalogId ? String(input.catalogId) : null;
  } else if (!partial) {
    value.catalogId = null;
  }

  if (input.trialUntil !== undefined) {
    if (input.trialUntil !== null && !isValidDate(input.trialUntil)) {
      throw invalid('Trial end date must be a date.');
    }
    value.trialUntil = input.trialUntil;
  } else if (!partial) {
    value.trialUntil = null;
  }

  if (input.amountAfterTrial !== undefined) {
    if (input.amountAfterTrial === null) {
      value.amountAfterTrial = null;
    } else {
      const after = Number(input.amountAfterTrial);
      if (Number.isNaN(after) || after < 0) throw invalid('Amount after trial must be a number.');
      value.amountAfterTrial = after;
    }
  } else if (!partial) {
    value.amountAfterTrial = null;
  }

  return value;
}
