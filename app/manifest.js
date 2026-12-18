// Lietotnes manifests: no tā pārlūks uzzina, ka SubSet var uzlikt uz sākuma
// ekrāna kā lietotni, nevis tikai atvērt kā lapu.
//
// Next.js no šī faila uztaisa /manifest.webmanifest un pats ieliek saiti uz to
// katrā lapā, tāpēc manifests dzīvo kodā, nevis public/ mapē — tad tas aug
// līdzi lietotnei un nav jāuztur divās vietās.
export default function manifest() {
  return {
    name: 'SubSet',
    short_name: 'SubSet',
    description: 'Abonementu pārvaldības lietotne: visi abonementi vienuviet.',
    lang: 'en',
    start_url: '/sakums',
    // Bez pārlūka adreses joslas un pogām — tāpēc uz telefona tā izskatās un
    // darbojas kā lietotne, nevis kā atvērta cilne.
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#4b36e0',
    theme_color: '#4b36e0',
    icons: [
      { src: '/app-icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/app-icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      // Android pats izlemj ikonas formu (aplis, kvadrāts ar noapaļotiem
      // stūriem) un apgriež to; šai versijai zīme ir mazāka, lai neapgrieztu.
      { src: '/app-icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
