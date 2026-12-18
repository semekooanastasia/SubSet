// web-push 4 ir ESM un noklusējuma eksporta nedod: tikai nosauktos.
import { sendNotification, setVapidDetails } from 'web-push';

// VAPID ir tas, kas pierāda push pakalpojumam (Google, Mozilla), ka ziņa nāk
// tiešām no šī servera. Atslēgu pāris tiek radīts vienu reizi:
//
//   npx web-push generate-vapid-keys
//
// Publiskā aiziet pārlūkam, privātā paliek vides mainīgajā. Repozitorijā
// privātā atslēga nenonāk nekad (DEFINITION_OF_DONE.md, 5. punkts).

export function readPushConfig(env = process.env) {
  const publicKey = env.VAPID_PUBLIC_KEY || '';
  const privateKey = env.VAPID_PRIVATE_KEY || '';

  // Kontaktadrese: pēc tās push pakalpojums sazinās, ja ar sūtīšanu kaut kas
  // nav kārtībā. Tai jābūt `mailto:` vai `https://`.
  const subject = env.VAPID_SUBJECT || 'mailto:subset@example.com';

  // Bez atslēgām serveris strādā tālāk, tikai bez paziņojumiem: tā lietotni
  // var izstrādāt un CI var iet cauri, neprasot noslēpumus.
  const enabled = Boolean(publicKey && privateKey);

  return {
    enabled,
    publicKey,
    privateKey,
    subject,
    // Cik bieži plānotājs skatās, vai kādam ir pienācis laiks. Piecpadsmit
    // minūtes ir pietiekami: atgādinājums ir dienu mērogā, nevis sekunžu.
    intervalMinutes: Number(env.PUSH_INTERVAL_MINUTES || 15),
  };
}

export function configureWebPush(config) {
  if (!config.enabled) return false;
  setVapidDetails(config.subject, config.publicKey, config.privateKey);
  return true;
}

// Sūtītājs ar vienu uzdevumu: nosūtīt un pateikt, kas sanāca. Plānotājs
// saņem to kā parametru, tāpēc testos to var aizstāt, nesūtot neko uz āru.
export function createSender() {
  return async function send(device, payload) {
    try {
      await sendNotification(
        {
          endpoint: device.endpoint,
          keys: { p256dh: device.p256dh, auth: device.auth },
        },
        JSON.stringify(payload),
      );
      return { ok: true };
    } catch (error) {
      // 404 un 410 nozīmē, ka ierīce vairs neeksistē: cilvēks atinstalēja
      // lietotni vai iztīrīja pārlūku. Tādu adresi glabāt nav jēgas.
      const gone = error?.statusCode === 404 || error?.statusCode === 410;
      return { ok: false, gone, status: error?.statusCode ?? 0, message: error?.message };
    }
  };
}
