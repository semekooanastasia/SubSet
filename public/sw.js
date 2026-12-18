// Service worker: lietotne atveras arī bez tīkla.
//
// Versija ir keša nosaukumā. Mainot šo failu, jāpaaugstina arī versija, citādi
// pārlūks turpina rādīt veco keša saturu.
const VERSION = 'v2';
const SHELL = `subset-shell-${VERSION}`;
const PAGES = `subset-pages-${VERSION}`;

// Next.js būvējumā failu nosaukumos ir jaucējkods, tāpēc sarakstu ar roku
// uzrakstīt nevar — tas novecotu katrā būvējumā. Tā vietā tiek kešots tas, kas
// jau ir pieprasīts, un pirmajā reizē paņemtas tikai ikonas.
const PRECACHE = [
  '/app-icons/icon-192.png',
  '/app-icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

// Vecās versijas keši tiek izmesti, citādi tie krājas bez gala.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('subset-') && !key.endsWith(VERSION))
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

function isStatic(url) {
  return url.pathname.startsWith('/_next/static/')
    || url.pathname.startsWith('/icons/')
    || url.pathname.startsWith('/logos/')
    || url.pathname.startsWith('/app-icons/')
    || url.pathname.startsWith('/decor/');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // API netiek kešots nekad. Abonementi un maksājumu datumi mainās, un parādīt
  // vecu summu ir sliktāk nekā neparādīt neko: cilvēks rīkotos pēc nepatiesas
  // informācijas, nezinot, ka tā ir veca.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Statiskie faili: nosaukumā ir jaucējkods, tāpēc saturs nemainās un kešu var
  // ņemt uzreiz.
  if (isStatic(url)) {
    event.respondWith(
      caches.match(request).then((hit) => hit || fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(SHELL).then((cache) => cache.put(request, copy));
        }
        return response;
      })),
    );
    return;
  }

  // Lapas: vispirms tīkls, lai redzētu svaigāko versiju; bez tīkla — pēdējā
  // saglabātā.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(PAGES).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('/sakums'))),
    );
  }
});

// ---------- Paziņojumi ar aizvērtu cilni ----------
// Pārlūkā nav plānotu lokālo paziņojumu: service worker pats pēc taimera
// nepamostas. Tāpēc brīdi izvēlas serveris un atsūta push, bet parādīt to var
// tikai šis fails.

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    // Bojāta vai sveša ziņa: labāk parādīt tukšu virsrakstu nekā neko.
  }

  // `tag` ir atgādinājuma atslēga. Ja tas pats atgādinājums atnāk divreiz
  // (vairākas ierīces, atkārtots mēģinājums), otrais aizstāj pirmo, nevis
  // krājas blakus.
  event.waitUntil(self.registration.showNotification(data.title || 'SubSet', {
    body: data.body || '',
    icon: '/app-icons/icon-192.png',
    badge: '/app-icons/icon-192.png',
    tag: data.alertId || 'subset',
    data: { url: data.url || '/pazinojumi' },
  }));
});

// Uzklikšķinot jāatveras konkrētā abonementa ekrānam, nevis sākumam: cilvēks
// nupat izlasīja par vienu maksājumu un grib redzēt tieši to.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/pazinojumi';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      // Jau atvērts logs tiek izmantots atkārtoti: jauns tikai mulsinātu.
      for (const window of windows) {
        if ('focus' in window) {
          if ('navigate' in window) window.navigate(url).catch(() => {});
          return window.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
