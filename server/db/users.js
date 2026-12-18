// Lietotāju un sesiju vaicājumi. SQL dzīvo šeit, maršruti to neraksta:
// tā katru vaicājumu var izlasīt vienuviet un redzēt, kas ar ko salīdzināts.

import { createToken, hashToken } from '../lib/tokens.js';

// Profils tādā formā, kādu gaida lietotne (`lib/session.js`).
// `hasPassword` paliek no testa servera laikiem, kad kontam paroles varēja
// arī nebūt. Tagad tā ir vienmēr, bet lauks tiek atdots: pēc tā iestatījumu
// ekrāns izvēlas "Change password" vai "Set password".
export function toProfile(row) {
  return { email: row.email, name: row.name, hasPassword: true };
}

export function findUserByEmail(pool, email) {
  return pool
    .query('select * from users where email = $1', [email])
    .then(({ rows }) => rows[0] ?? null);
}

export function findUserById(pool, id) {
  return pool
    .query('select * from users where id = $1', [id])
    .then(({ rows }) => rows[0] ?? null);
}

export function createUser(pool, { email, name, passwordHash }) {
  return pool
    .query(
      `insert into users (email, name, password_hash)
       values ($1, $2, $3)
       returning *`,
      [email, name, passwordHash],
    )
    .then(({ rows }) => rows[0]);
}

export function setUserPassword(pool, userId, passwordHash) {
  return pool.query('update users set password_hash = $1 where id = $2', [passwordHash, userId]);
}

// Jauna sesija. Atpakaļ nāk pats marķieris — bāzē nonāk tikai tā sha256,
// un pēc tam to vairs nevar atjaunot.
export async function startSession(pool, userId, days) {
  const token = createToken();
  await pool.query(
    `insert into sessions (token_hash, user_id, expires_at)
     values ($1, $2, now() + make_interval(days => $3))`,
    [hashToken(token), userId, days],
  );
  return token;
}

// Lietotājs pēc marķiera. Beidzies marķieris neder: termiņu pārbauda pats
// SQL, lai starp pārbaudi un lietošanu nebūtu plaisas.
export function findUserByToken(pool, token) {
  if (!token) return Promise.resolve(null);
  return pool
    .query(
      `select users.*
         from sessions
         join users on users.id = sessions.user_id
        where sessions.token_hash = $1
          and sessions.expires_at > now()`,
      [hashToken(token)],
    )
    .then(({ rows }) => rows[0] ?? null);
}

export function endSession(pool, token) {
  return pool.query('delete from sessions where token_hash = $1', [hashToken(token)]);
}

// Visas lietotāja sesijas. Tiek izsaukts pēc paroles maiņas un atjaunošanas:
// ja paroli nozaga, mainīt to ir bezjēdzīgi, kamēr vecais marķieris strādā.
export function endAllSessions(pool, userId) {
  return pool.query('delete from sessions where user_id = $1', [userId]);
}

// Paroles atjaunošanas marķieris. Tāpat kā sesijai, bāzē glabājas tikai
// jaucējsumma: no datubāzes nevar paņemt saiti un pārņemt kontu.
export async function createPasswordReset(pool, userId, minutes) {
  const token = createToken();
  await pool.query(
    `insert into password_resets (token_hash, user_id, expires_at)
     values ($1, $2, now() + make_interval(mins => $3))`,
    [hashToken(token), userId, minutes],
  );
  return token;
}

// Marķiera izmantošana. `update ... where used_at is null` un atgriešana
// vienā solī nozīmē, ka divi vienlaicīgi pieprasījumi nevar to izmantot abi.
export function consumePasswordReset(pool, token) {
  if (!token) return Promise.resolve(null);
  return pool
    .query(
      `update password_resets
          set used_at = now()
        where token_hash = $1
          and used_at is null
          and expires_at > now()
        returning user_id`,
      [hashToken(token)],
    )
    .then(({ rows }) => rows[0]?.user_id ?? null);
}

// Visas sesijas, izņemot pašreizējo. Pēc paroles maiņas citās ierīcēs
// palikušie marķieri pārstāj derēt, bet tas, kurš tikko mainīja paroli,
// netiek izmests ārā no lietotnes.
export function endOtherSessions(pool, userId, token) {
  return pool.query('delete from sessions where user_id = $1 and token_hash <> $2', [
    userId,
    hashToken(token),
  ]);
}
