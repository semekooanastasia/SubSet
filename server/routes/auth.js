import { Router } from 'express';
import {
  consumePasswordReset,
  createPasswordReset,
  createUser,
  endAllSessions,
  endOtherSessions,
  endSession,
  findUserByEmail,
  findUserById,
  setUserPassword,
  startSession,
  toProfile,
} from '../db/users.js';
import { requireAuth } from '../lib/auth-middleware.js';
import { fail } from '../lib/errors.js';
import { hashPassword, passwordOk, verifyPassword } from '../lib/passwords.js';
import { requireEmail } from '../lib/validate.js';

const RESET_MINUTES = 30;

// PostgreSQL kods unikalitātes pārkāpumam. Divi vienlaicīgi reģistrācijas
// pieprasījumi ar vienu e-pastu var abi izturēt pārbaudi un abi mēģināt
// ierakstīt; otro apstādina pati datubāze, un tas ir vienīgais drošais slānis.
const UNIQUE_VIOLATION = '23505';

export function authRoutes(pool, config) {
  const router = Router();
  const session = (userId) => startSession(pool, userId, config.sessionDays);

  // Vai kontam jau ir parole. No atbildes ekrāns izlemj, vai prasīt paroli
  // (ieeja) vai lūgt to izveidot (reģistrācija).
  router.post('/check', async (req, res) => {
    const email = requireEmail(req.body?.email);
    const user = await findUserByEmail(pool, email);
    res.json({ exists: Boolean(user) });
  });

  router.post('/register', async (req, res) => {
    const email = requireEmail(req.body?.email);
    const name = String(req.body?.name ?? '').trim();
    const password = String(req.body?.password ?? '');

    if (!name) throw fail(422, 'VALID-01', 'Name is required.');
    if (!passwordOk(password)) {
      throw fail(422, 'VALID-02', 'The password does not meet the requirements.');
    }

    const passwordHash = await hashPassword(password);
    let user;
    try {
      user = await createUser(pool, { email, name, passwordHash });
    } catch (error) {
      if (error?.code === UNIQUE_VIOLATION) {
        throw fail(409, 'AUTH-05', 'This account already exists. Sign in instead.');
      }
      throw error;
    }

    res.status(201).json({ token: await session(user.id), user: toProfile(user) });
  });

  router.post('/login', async (req, res) => {
    const email = requireEmail(req.body?.email);
    const user = await findUserByEmail(pool, email);

    // Testa serveris šķiroja "konta nav" (404) un "parole nepareiza" (401), un
    // lietotne to izmanto: nezināmu e-pastu tā aizved uz reģistrāciju. Tas
    // nozīmē, ka pēc atbildes var uzzināt, vai e-pasts sistēmā ir. Līgums šeit
    // netiek lauzts; ja reģistrēto adrešu slēpšana kļūs svarīga, jāmaina abi
    // gali reizē — serveris un ieejas ekrāns.
    if (!user) throw fail(404, 'AUTH-06', 'There is no account with this email yet.');
    if (!(await verifyPassword(req.body?.password, user.password_hash))) {
      throw fail(401, 'AUTH-04', 'The password is not correct.');
    }

    res.json({ token: await session(user.id), user: toProfile(user) });
  });

  // Izeja. Lietotne pagaidām tikai izmet marķieri no pārlūka atmiņas, un
  // serverī tas paliktu derīgs vēl mēnesi; šis ceļš to tiešām anulē.
  router.post('/logout', requireAuth(pool), async (req, res) => {
    await endSession(pool, req.token);
    res.status(204).end();
  });

  // Aizmirsta parole. Atbilde ir vienāda arī tad, ja konta nav — citādi pēc
  // tās varētu pa vienai pārbaudīt, kuras adreses sistēmā ir reģistrētas.
  router.post('/reset/request', async (req, res) => {
    const email = requireEmail(req.body?.email);
    const user = await findUserByEmail(pool, email);

    if (user) {
      const token = await createPasswordReset(pool, user.id, RESET_MINUTES);
      const link = `${config.appOrigin}/ieeja/jauna-parole?token=${token}`;
      // Īsts serveris sūtītu vēstuli. Pasta sūtīšanas šajā darbā nav, tāpēc
      // izstrādē saite nonāk servera žurnālā. Atbildē tā neatgriežas nekad:
      // testa serveris to darīja (`devLink`), un tas nozīmētu, ka svešu kontu
      // var pārņemt ikviens, kas zina e-pastu.
      if (config.logResetLinks) {
        console.log(`[subset] paroles atjaunošanas saite priekš ${email}: ${link}`);
      }
    }

    res.json({ sent: true, expiresInMinutes: RESET_MINUTES });
  });

  router.post('/reset/confirm', async (req, res) => {
    const password = String(req.body?.password ?? '');

    // Marķieris tiek izlietots pirms paroles pārbaudes vai pēc tās? Pēc:
    // citādi lietotājs ar par īsu paroli pazaudētu saiti un būtu spiests
    // prasīt jaunu.
    if (!passwordOk(password)) {
      throw fail(422, 'VALID-02', 'The new password does not meet the requirements.');
    }

    const userId = await consumePasswordReset(pool, req.body?.token);
    if (!userId) throw fail(410, 'AUTH-07', 'This link is no longer valid. Ask for a new one.');

    await setUserPassword(pool, userId, await hashPassword(password));
    // Paroli atjauno tad, kad to vairs nezina vai tā ir nozagta. Vecās sesijas
    // tiek izmestas: citādi tas, kas paroli zināja, paliktu iekšā.
    await endAllSessions(pool, userId);

    const user = await findUserById(pool, userId);

    res.json({ token: await session(user.id), user: toProfile(user) });
  });

  router.patch('/password', requireAuth(pool), async (req, res) => {
    const next = String(req.body?.next ?? '');

    if (!(await verifyPassword(req.body?.current, req.user.password_hash))) {
      throw fail(403, 'AUTH-03', 'The current password is not correct.');
    }
    if (!passwordOk(next)) {
      throw fail(422, 'VALID-02', 'The new password does not meet the requirements.');
    }
    if (await verifyPassword(next, req.user.password_hash)) {
      throw fail(422, 'VALID-03', 'The new password must differ from the current one.');
    }

    await setUserPassword(pool, req.user.id, await hashPassword(next));
    // Pārējās ierīces tiek izmestas, pašreizējā paliek: lietotne pēc maiņas
    // turpina ar to pašu marķieri un citādi uzreiz izkristu uz ieejas ekrānu.
    await endOtherSessions(pool, req.user.id, req.token);

    res.json({ user: toProfile(req.user) });
  });

  return router;
}
