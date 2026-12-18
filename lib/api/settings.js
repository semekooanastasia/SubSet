// Atgādinājumu iestatījumi. Tie dzīvo serverī, nevis ierīcē, jo push sūta
// serveris: ja tas nezina, par cik dienām brīdināt, cilvēks ieliktu "3 dienas"
// un turpinātu saņemt par divām. Motīvs (`theme`) paliek ierīcē — tas ir par
// ekrānu, nevis par kontu.
import { request } from './client.js';

export function fetchSettings(signal) {
  return request('/api/settings', { signal });
}

export function patchSettings(changes) {
  return request('/api/settings', { method: 'PATCH', body: changes });
}
