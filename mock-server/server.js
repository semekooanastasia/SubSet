// SubSet testa serveris. Bez atkarībām: node mock-server/server.js
//
// Scenāriji demonstrācijai (vides mainīgais MOCK_SCENARIO):
//   ok    — normāla atbilde (noklusējums)
//   empty — abonementu saraksts ir tukšs
//   error — serveris atbild ar 500 (ekrāna kļūdas stāvoklis)
//   slow  — atbilde pēc 3 sekundēm (ekrāna ielādes stāvoklis)

import { createServer } from 'node:http';
import { CATALOG, seedSubscriptions } from './data.js';

const PORT = Number(process.env.MOCK_PORT || 4000);
const SCENARIO = process.env.MOCK_SCENARIO || 'ok';
const LATENCY = SCENARIO === 'slow' ? 3000 : 400;
// No kurienes nāk lietotne: tur ved paroles atjaunošanas saite.
const APP_ORIGIN = process.env.APP_ORIGIN || 'http://localhost:3100';

let subscriptions = SCENARIO === 'empty' ? [] : seedSubscriptions();
let nextId = subscriptions.length + 1;

// Konti glabājas atmiņā, kamēr serveris strādā: e-pasts -> parole.
// Pirmajā ieejā parole vēl nav uzlikta, tāpēc to var uzlikt bez vecās.
const accounts = new Map();
// Vārds atsevišķi no paroles: `accounts` vērtību lasa un pārraksta paroles
// maiņa un atjaunošana, un vārdam ar to nav nekāda sakara.
const names = new Map();

// Paroles atjaunošanas marķieri: marķieris -> { email, expires }.
// Testa serveris nesūta pastu, tāpēc saiti tas izdrukā konsolē un atdod
// atbildē kā devLink. Īsts serveris to nekad nedarītu.
const resetTokens = new Map();
const RESET_MINUTES = 30;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Client',
  'Access-Control-Max-Age': '600',
};

function send(res, status, body) {
  const payload = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, { ...CORS, 'Content-Type': 'application/json; charset=utf-8' });
  res.end(payload);
}

function fail(res, status, code, message) {
  send(res, status, { error: { code, message } });
}

async function readBody(req) {
  const chunks = [];
  try {
    for await (const chunk of req) chunks.push(chunk);
  } catch {
    // Klients aizvēra savienojumu, kamēr sūtīja ķermeni.
    return null;
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return null;
  }
}

function tokenFor(email) {
  return `mock-token-${Buffer.from(email).toString('base64url')}`;
}

function profile(email) {
  return {
    email,
    // Vārdu prasa reģistrācijā. Kontiem, kas radīti pirms tam, tā nav, un tad
    // paliek e-pasta sākums — tas ir sliktāk, bet labāk nekā tukšs profils.
    name: names.get(email) || email.split('@')[0],
    hasPassword: Boolean(accounts.get(email)),
  };
}

function requireAuth(req, res) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    fail(res, 401, 'AUTH-01', 'Authorization required.');
    return false;
  }
  return true;
}

function validate(body) {
  if (!body) return 'Invalid JSON.';
  if (!body.name || !String(body.name).trim()) return 'Name is required.';
  if (body.amount === undefined || Number.isNaN(Number(body.amount))) return 'Amount is required.';
  if (!body.nextPayment) return 'Next payment date is required.';
  return null;
}

async function handle(req, res) {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = url.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }

  await new Promise((resolve) => setTimeout(resolve, LATENCY));

  if (SCENARIO === 'error' && path !== '/api/health') {
    fail(res, 500, 'SYNC-01', 'The mock server is returning an error (MOCK_SCENARIO=error).');
    return;
  }

  if (path === '/api/health') {
    send(res, 200, { status: 'ok', scenario: SCENARIO });
    return;
  }

  // Vai konts jau ir? No tā ekrāns izlemj, vai prasīt paroli vai to izveidot.
  if (path === '/api/auth/check' && req.method === 'POST') {
    const body = await readBody(req);
    if (!body?.email || !String(body.email).includes('@')) {
      fail(res, 400, 'AUTH-02', 'Invalid email format.');
      return;
    }
    // Konts bez paroles skaitās nepabeigts: tādam parole vēl jāizveido.
    send(res, 200, { exists: Boolean(accounts.get(String(body.email))) });
    return;
  }

  // Jauns konts: e-pasts + parole.
  if (path === '/api/auth/register' && req.method === 'POST') {
    const body = await readBody(req);
    const email = String(body?.email || '');
    const password = String(body?.password || '');
    const name = String(body?.name || '').trim();
    if (!email.includes('@')) {
      fail(res, 400, 'AUTH-02', 'Invalid email format.');
      return;
    }
    if (!name) {
      fail(res, 422, 'VALID-01', 'Name is required.');
      return;
    }
    if (password.length < 10 || !/\d/.test(password)) {
      fail(res, 422, 'VALID-02', 'The password does not meet the requirements.');
      return;
    }
    if (accounts.get(email)) {
      fail(res, 409, 'AUTH-05', 'This account already exists. Sign in instead.');
      return;
    }
    accounts.set(email, password);
    names.set(email, name);
    send(res, 201, { token: tokenFor(email), user: profile(email) });
    return;
  }

  // Ieeja: parole tiek pārbaudīta.
  if (path === '/api/auth/login' && req.method === 'POST') {
    const body = await readBody(req);
    const email = String(body?.email || '');
    if (!email.includes('@')) {
      fail(res, 400, 'AUTH-02', 'Invalid email format.');
      return;
    }
    const stored = accounts.get(email);
    if (!stored) {
      fail(res, 404, 'AUTH-06', 'There is no account with this email yet.');
      return;
    }
    if (String(body?.password || '') !== stored) {
      fail(res, 401, 'AUTH-04', 'The password is not correct.');
      return;
    }
    send(res, 200, { token: tokenFor(email), user: profile(email) });
    return;
  }

  // Aizmirsta parole: serveris izveido marķieri uz 30 minūtēm.
  // Atbilde ir vienāda arī tad, ja konta nav — citādi pēc tās varētu uzzināt,
  // kuri e-pasti sistēmā ir reģistrēti.
  if (path === '/api/auth/reset/request' && req.method === 'POST') {
    const body = await readBody(req);
    const email = String(body?.email || '');
    if (!email.includes('@')) {
      fail(res, 400, 'AUTH-02', 'Invalid email format.');
      return;
    }
    if (!accounts.has(email)) {
      send(res, 200, { sent: true });
      return;
    }
    const token = Buffer.from(`${email}:${Date.now()}`).toString('base64url');
    resetTokens.set(token, { email, expires: Date.now() + RESET_MINUTES * 60 * 1000 });
    const link = `${APP_ORIGIN}/ieeja/jauna-parole?token=${token}`;
    console.log(`[mock] paroles atjaunošanas saite priekš ${email}: ${link}`);
    send(res, 200, { sent: true, expiresInMinutes: RESET_MINUTES, devLink: link });
    return;
  }

  // Jaunā parole pēc saites. Marķieris der vienu reizi.
  if (path === '/api/auth/reset/confirm' && req.method === 'POST') {
    const body = await readBody(req);
    const token = String(body?.token || '');
    const next = String(body?.password || '');
    const entry = resetTokens.get(token);
    if (!entry || entry.expires < Date.now()) {
      resetTokens.delete(token);
      fail(res, 410, 'AUTH-07', 'This link is no longer valid. Ask for a new one.');
      return;
    }
    if (next.length < 10 || !/\d/.test(next)) {
      fail(res, 422, 'VALID-02', 'The new password does not meet the requirements.');
      return;
    }
    resetTokens.delete(token);
    accounts.set(entry.email, next);
    send(res, 200, { token: tokenFor(entry.email), user: profile(entry.email) });
    return;
  }

  // Paroles maiņa. Marķieris satur e-pastu, tāpēc kontu var atrast no tā.
  if (path === '/api/auth/password' && req.method === 'PATCH') {
    if (!requireAuth(req, res)) return;
    const body = await readBody(req);
    const token = (req.headers.authorization || '').slice('Bearer '.length);
    let email = '';
    try {
      email = Buffer.from(token.replace('mock-token-', ''), 'base64url').toString('utf8');
    } catch {
      email = '';
    }
    if (!accounts.has(email)) {
      fail(res, 401, 'AUTH-01', 'Authorization required.');
      return;
    }

    const stored = accounts.get(email);
    const next = String(body?.next || '');

    if (stored !== null && String(body?.current || '') !== stored) {
      fail(res, 403, 'AUTH-03', 'The current password is not correct.');
      return;
    }
    if (next.length < 10 || !/\d/.test(next)) {
      fail(res, 422, 'VALID-02', 'The new password does not meet the requirements.');
      return;
    }
    if (stored !== null && next === stored) {
      fail(res, 422, 'VALID-03', 'The new password must differ from the current one.');
      return;
    }

    accounts.set(email, next);
    send(res, 200, { user: profile(email) });
    return;
  }

  if (path === '/api/catalog' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    send(res, 200, { items: CATALOG });
    return;
  }

  if (path === '/api/subscriptions') {
    if (!requireAuth(req, res)) return;

    if (req.method === 'GET') {
      send(res, 200, { items: subscriptions });
      return;
    }

    if (req.method === 'POST') {
      const body = await readBody(req);
      const problem = validate(body);
      if (problem) {
        fail(res, 422, 'VALID-01', problem);
        return;
      }
      const created = {
        id: `sub-${nextId += 1}`,
        catalogId: body.catalogId ?? null,
        name: String(body.name).trim(),
        planLabel: body.planLabel ?? '',
        amount: Number(body.amount),
        cycle: body.cycle === 'yearly' ? 'yearly' : 'monthly',
        category: body.category ?? 'Other',
        nextPayment: body.nextPayment,
        trialUntil: body.trialUntil ?? null,
        amountAfterTrial: body.amountAfterTrial ?? null,
      };
      subscriptions = [...subscriptions, created];
      send(res, 201, created);
      return;
    }
  }

  const match = path.match(/^\/api\/subscriptions\/([\w-]+)$/);
  if (match) {
    if (!requireAuth(req, res)) return;
    const id = match[1];
    const index = subscriptions.findIndex((item) => item.id === id);
    if (index === -1) {
      fail(res, 404, 'SUB-404', 'Abonements nav atrasts.');
      return;
    }

    if (req.method === 'GET') {
      send(res, 200, subscriptions[index]);
      return;
    }

    if (req.method === 'PATCH') {
      const body = await readBody(req);
      if (!body) {
        fail(res, 400, 'VALID-02', 'Invalid JSON.');
        return;
      }
      const updated = { ...subscriptions[index], ...body, id };
      subscriptions = subscriptions.map((item, i) => (i === index ? updated : item));
      send(res, 200, updated);
      return;
    }

    if (req.method === 'DELETE') {
      subscriptions = subscriptions.filter((item) => item.id !== id);
      send(res, 204);
      return;
    }
  }

  fail(res, 404, 'HTTP-404', `Unknown path: ${req.method} ${path}`);
}

// Pārlūks var aizvērt savienojumu, kamēr atbilde vēl top (piemēram, pāreja uz
// citu lapu). Agrāk tāda kļūda izgāzās kā neapstrādāts solījums un apturēja
// serveri; tagad tā tiek norīta, un serveris strādā tālāk.
const server = createServer((req, res) => {
  req.on('error', () => {});
  handle(req, res).catch((error) => {
    if (res.writableEnded || error?.code === 'ECONNRESET') return;
    try {
      fail(res, 500, 'SRV-01', 'The mock server failed to handle the request.');
    } catch {
      /* savienojums jau aizvērts */
    }
  });
});

server.listen(PORT, () => {
  console.log(`SubSet mock server: http://localhost:${PORT}  (scenario: ${SCENARIO})`);
});
