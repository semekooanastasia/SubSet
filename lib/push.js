// Pieteikšanās uz push paziņojumiem.
//
// Šis ir uzlabojums virs lokālajiem paziņojumiem (`lib/notifications.js`), nevis
// to aizstājējs. Ja kaut kas no šīs ķēdes neizdodas — pārlūks neprot push,
// serveris vēl neatbild, lietotājs ir bezsaistē — lietotne turpina strādāt ar
// lokālajiem paziņojumiem, un konsolē nav kļūdu. To prasa SP1-1 pēdējais
// akcepta kritērijs.
import { deletePushSubscription, fetchPushKey, savePushSubscription } from './api/push.js';

export function pushSupported() {
  return typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window;
}

// VAPID atslēga nāk kā base64url teksts, bet `applicationServerKey` prasa
// baitus. `atob` saprot tikai parasto base64, tāpēc divas zīmes jāmaina atpakaļ
// un garums jāpapildina līdz dalāmam ar četri.
function toBytes(base64url) {
  const base64 = String(base64url).replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function registration() {
  if (!pushSupported()) return null;
  try {
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

// Atgriež, kas sanāca:
//   'ok'          — serveris pieteikumu pieņēma, atgādinājums atnāks arī ar
//                   aizvērtu cilni;
//   'unavailable' — serverim nav VAPID atslēgu (PUSH-01). Tas nav salūzis, tas
//                   vēl nav sagatavots, un cilvēkam jāredz tieši tas;
//   'failed'      — viss pārējais: nav tīkla, pārlūks atteica pieteikumu.
// Visos trijos gadījumos lokālie atgādinājumi turpina strādāt.
export async function enablePush() {
  const worker = await registration();
  if (!worker || Notification.permission !== 'granted') return 'failed';

  try {
    const { publicKey } = await fetchPushKey();
    if (!publicKey) return 'unavailable';

    // Jau esošs pieteikums tiek izmantots atkārtoti. Jauns ar citu atslēgu
    // izmestu veco, un serveris sūtītu uz adresi, kuras vairs nav.
    const existing = await worker.pushManager.getSubscription();
    const subscription = existing || await worker.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: toBytes(publicKey),
    });

    await savePushSubscription({
      ...subscription.toJSON(),
      // Bez laika joslas serveris nezina, kad cilvēkam ir deviņi no rīta:
      // atgādinājuma laiku rēķina pēc ierīces vietējā laika.
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      userAgent: navigator.userAgent,
    });
    return 'ok';
  } catch (error) {
    // Serveris vēl neprot push vai nav sasniedzams: paliek lokālie paziņojumi.
    return error?.code === 'PUSH-01' ? 'unavailable' : 'failed';
  }
}

export async function disablePush() {
  const worker = await registration();
  if (!worker) return;

  try {
    const subscription = await worker.pushManager.getSubscription();
    if (!subscription) return;

    // Vispirms serverim, tad pārlūkam. Otrādi serveris turpinātu sūtīt uz
    // adresi, kuru neviens vairs neklausās.
    await deletePushSubscription(subscription.endpoint).catch(() => {});
    await subscription.unsubscribe();
  } catch {
    /* pieteikumu neizdevās atsaukt */
  }
}

// Vai ierīcei ir dzīvs push pieteikums. Pēc šī lietotne izlemj, vai lokālais
// taimeris vēl ir vajadzīgs: ja sūta serveris, otrs avots nozīmētu divus
// paziņojumus par vienu maksājumu.
export async function hasPushSubscription() {
  const worker = await registration();
  if (!worker) return false;
  try {
    return Boolean(await worker.pushManager.getSubscription());
  } catch {
    return false;
  }
}
