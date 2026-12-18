import { request } from './client.js';

// Vai kontam jau ir parole. No atbildes ekrāns izlemj, vai prasīt paroli
// (ieeja) vai lūgt to izveidot (reģistrācija).
export function checkAccount(email) {
  return request('/api/auth/check', { method: 'POST', body: { email } });
}

export function login(email, password) {
  return request('/api/auth/login', { method: 'POST', body: { email, password } });
}

// Vārds nāk no reģistrācijas ekrāna: to rāda profils, un izrēķināt to no
// e-pasta nozīmē uzminēt (no "jauns@..." sanāk "jauns").
export function register(email, password, name) {
  return request('/api/auth/register', {
    method: 'POST',
    body: { email, password, name },
  });
}

// Paroles maiņa. Pirmajā reizē `current` ir tukšs — serveris to pieņem,
// kamēr kontam vēl nav paroles.
export function changePassword(current, next) {
  return request('/api/auth/password', { method: 'PATCH', body: { current, next } });
}

// Aizmirsta parole: serveris nosūta saiti ar marķieri. Testa serveris pastu
// nesūta, tāpēc tas atdod devLink — īsts serveris to nekad nedarītu.
export function requestReset(email) {
  return request('/api/auth/reset/request', { method: 'POST', body: { email } });
}

// Jaunā parole pēc saites. Atbildē ir sesija, tāpēc pēc tam nav jāieiet vēlreiz.
export function confirmReset(token, password) {
  return request('/api/auth/reset/confirm', { method: 'POST', body: { token, password } });
}
