// Push paziņojumu galapunkti. Līgumu skatīt `docs/API.md`.
import { request } from './client.js';

// Publiskā VAPID atslēga. Bez autorizācijas: tā ir publiska pēc definīcijas,
// un pārlūkam tā vajadzīga, pirms vēl ir ko parakstīt.
export function fetchPushKey(signal) {
  return request('/api/push/key', { signal });
}

export function savePushSubscription(subscription) {
  return request('/api/push/subscriptions', { method: 'POST', body: subscription });
}

export function deletePushSubscription(endpoint) {
  return request('/api/push/subscriptions', { method: 'DELETE', body: { endpoint } });
}
