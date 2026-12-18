import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

// scrypt ir pašā Node (`node:crypto`), tāpēc paroļu glabāšanai nav vajadzīga
// neviena ārēja bibliotēka. Tas ir apzināti lēns un prasa atmiņu: tieši tāpēc
// zagtu jaucējsummu sarakstu nevar ātri pāršķirot ar vārdnīcu.
//
// N = 2^15 nozīmē ~32 MiB uz vienu pārbaudi un ~100 ms uz parastas mašīnas.
// Lielāks N ir drošāks, bet tad pieteikšanās sāk manāmi kavēties, un serveri
// var nogāzt ar paroļu pieprasījumu plūsmu. `maxmem` jāceļ virs N*r*128,
// citādi Node atsakās rēķināt.
const PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

// Formāts: scrypt$N$r$p$sāls$atslēga. Parametri glabājas kopā ar jaucējsummu,
// lai tos vēlāk varētu palielināt, nepiespiežot visus mainīt paroli: vecās
// jaucējsummas turpina darboties ar saviem parametriem.
export async function hashPassword(password) {
  const salt = randomBytes(SALT_LENGTH);
  const key = await scrypt(String(password), salt, KEY_LENGTH, PARAMS);
  return [
    'scrypt',
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString('base64'),
    key.toString('base64'),
  ].join('$');
}

export async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

  const [, n, r, p, salt, key] = parts;
  const expected = Buffer.from(key, 'base64');
  let actual;
  try {
    actual = await scrypt(String(password), Buffer.from(salt, 'base64'), expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: PARAMS.maxmem,
    });
  } catch {
    // Bojāta vai citā formātā glabāta jaucējsumma: parole vienkārši nesakrīt.
    return false;
  }

  // Salīdzinājums bez laika noplūdes: parastais `===` apstājas pirmajā
  // atšķirīgajā baitā, un pēc atbildes laika var pa vienam uzminēt atslēgu.
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// Paroles prasības. Tās pašas, kas lietotnē (`lib/domain/password.js`), bet
// uzrakstītas šeit vēlreiz ar nolūku: pārbaude pārlūkā ir ērtība lietotājam,
// nevis aizsardzība — pieprasījumu var nosūtīt arī bez lietotnes. Turklāt
// `server/` jāspēj izvietot atsevišķi, bez lietotnes failiem.
// Ka abi saraksti sakrīt, pārbauda `tests/passwords.test.js`.
export const MIN_LENGTH = 10;

export const COMMON_PASSWORDS = [
  '1234567890', 'password', 'password1', 'password123', 'qwertyuiop',
  'qwerty123', '123456789', '12345678910', 'iloveyou1', 'adminadmin',
  'letmein123', 'welcome123', 'abc12345678', 'subset1234',
];

const COMMON = new Set(COMMON_PASSWORDS);

export function passwordOk(value = '') {
  const password = String(value);
  if (password.length < MIN_LENGTH) return false;
  if (!/\d/.test(password)) return false;
  return !COMMON.has(password.toLowerCase());
}
