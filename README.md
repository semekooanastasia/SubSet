# SubSet

```bash
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:4000
npm start                    # testa serveris portā 4000 + lietotne http://localhost:3100
```

Ar īsto serveri (vajadzīgs PostgreSQL, skatīt [server/README.md](server/README.md)):

```bash
createdb subset
npm run api:install
npm run api                  # API portā 4000: migrācijas + serveris
npm run dev                  # lietotne http://localhost:3100
```

Abi serveri atbild pēc viena līguma un vienā portā, tāpēc lietotnē nekas nav
jāmaina — jāpalaiž viens vai otrs. Testa serveri un lietotni var palaist arī
atsevišķi: `npm run mock` un `npm run dev`.

[![CI](https://github.com/semekooanastasia/SubSet/actions/workflows/ci.yml/badge.svg)](https://github.com/semekooanastasia/SubSet/actions/workflows/ci.yml)

Abonementu pārvaldības lietotne: apkopo visus lietotāja aktīvos abonementus vienuviet,
rāda gaidāmos maksājumus laika skalā un brīdina pirms naudas norakstīšanas.

Saskarnes valoda ir angļu, un vizuālais slānis seko jaunajam Figma maketam
(sākuma ekrāns S-04, mezgls `100:1728`). Summas joprojām tiek formatētas ar
komatu (`lv-LV`), tāpat kā maketā: `49,97€`.

RTU studiju projekts (4. kurss). Autore: Anastasija Semeko.

### Testa servera scenāriji

Ekrāna stāvokļus var demonstrēt, palaižot testa serveri ar citu scenāriju:

| Komanda | Ko rāda sākuma ekrāns |
| --- | --- |
| `npm run mock` | S-04 dati — pieci abonementi un kopsummas |
| `npm run mock:empty` | S-04B tukšais stāvoklis |
| `npm run mock:error` | S-04C kļūdas stāvoklis |
| `npm run mock:slow` | S-04A ielādes stāvoklis (atbilde pēc 3 s) |

### Testi

```bash
npm test                       # lietotnes vienībtesti (node:test, bez papildu atkarībām)
npm run test:server            # servera testi pret PostgreSQL (createdb subset_test)
```

Būvēšana: `npm run build`. Būvēto versiju var apskatīt ar `npm run preview`
(ports 3200) — service worker strādā tikai tajā, izstrādes serverī tas netiek
reģistrēts, lai kešs netraucētu karsto pārlādi.

## Tehnoloģijas

- Next.js 16 (App Router) + React 19, bez UI bibliotēkām
- Serveris: Node.js + Express, dati PostgreSQL (`pg`, SQL migrācijas bez ORM)
- Paroles: `scrypt` no `node:crypto`; sesija — nejaušs marķieris, bāzē tikai tā jaucējsumma
- Tipogrāfija: Inter caur `next/font/google`; krāsas un atstatumi — CSS mainīgie `app/globals.css`
- Dati nāk no REST API `server/`; izstrādē to var aizstāt testa serveris `mock-server/` (tīrs Node, bez atkarībām)
- Sesijas marķieris un lietotāja iestatījumi tiek glabāti pārlūkā (`localStorage`)
- Push paziņojumi: serveris sūta Web Push, `service worker` tos rāda arī ar aizvērtu cilni
- Instalējama lietotne (PWA): manifests `app/manifest.js`, service worker `public/sw.js`.
  Lietotni var uzlikt uz telefona sākuma ekrāna; bez tīkla tā atveras no keša.
  API netiek kešots nekad, lai neparādītos vecas summas.
- Vienībtesti ar `node:test`

## Struktūra

| Ceļš | Saturs |
| --- | --- |
| `app/` | Maršruti (prototipa ekrāni), globālie stili un dizaina tokeni |
| `app/(app)/` | Ekrāni aiz autentifikācijas ar kopīgu navigāciju |
| `components/ui/` | Atkārtoti lietojamie UI elementi |
| `components/states/` | Ielādes, tukšais un kļūdas stāvoklis |
| `components/providers/` | Datu glabātuve (`StoreProvider`) |
| `lib/api/` | API klients: bāzes adrese, galvenes, viens kļūdas tips, galapunkti |
| `lib/domain/` | Naudas un datumu loģika, kategorijas |
| `public/icons/` | Saskarnes ikonas no Figma (SVG) |
| `public/logos/` | Pakalpojumu logotipi no Figma |
| `public/decor/` | Sākuma ekrāna gradienta gaismas plankumi (SVG) |
| `public/app-icons/` | Lietotnes ikonas PWA manifestam (`npm run icons`) |
| `server/` | REST API: Express, PostgreSQL, migrācijas, testi |
| `mock-server/` | Testa serveris bez atkarībām (izstrādei un ekrāna stāvokļiem) |
| `tests/` | Vienībtesti naudas, datumu un .csv loģikai |
| `docs/` | Sprinta plāni, API līgums un aizpildītā sprinta kartīte |

## Arhitektūra

- **Serveris** — `server/`. Express maršruti plānā slānī; SQL dzīvo `server/db/`,
  pārbaudes un paroļu loģika — `server/lib/`. Katrs vaicājums par abonementiem
  satur `user_id`, tāpēc svešs ieraksts neatveras arī pēc tieša identifikatora.
- **API klients** — `lib/api/client.js`. Bāzes adrese nāk no `NEXT_PUBLIC_API_URL`,
  galvenes (`Accept`, `Content-Type`, `Authorization`, `X-Client`) tiek veidotas vienā vietā,
  visas kļūdas tiek pārveidotas vienā tipā `ApiError` ar lauku `code`.
- **Vertikālā šķēle** — `/ieeja` → `POST /api/auth/login` → marķieris sesijā →
  `/sakums` → `GET /api/subscriptions` + `GET /api/catalog` → saraksts un kopsummas ekrānā.
  Pievienošana: `/pievienot` → `POST /api/subscriptions` → atjaunināts saraksts.
- **Četri ekrāna stāvokļi** sākuma ekrānā: ielāde (S-04A), tukšs (S-04B), kļūda (S-04C), dati (S-04).
- **Domēna slānis** — `lib/domain/`. Visi naudas un datumu aprēķini ir ārpus komponentēm,
  tīrās funkcijās, kuras sedz `tests/`.
- **Ikonas** — `components/ui/Icon.js` ielādē SVG no `public/icons/` kā CSS masku,
  tāpēc krāsu dod `currentColor` un viena ikona der abos režīmos. Pakalpojumu logotipi
  (`public/logos/`) ir attēli ar savām zīmola krāsām; sasaiste ir `lib/domain/logos.js`.

Galapunkti, kļūdu kodi, autorizācijas modelis un abu serveru salīdzinājums:
[docs/API.md](docs/API.md).

## Maršruti

| Maršruts | Prototipa ekrāns |
| --- | --- |
| `/ieeja` | S-01 / S-02 Ieeja |
| `/sakums` | S-04 Sākums un tā stāvokļi |
| `/pievienot` | S-05 Katalogs |
| `/pievienot/[serviceId]` | S-06 Abonementa dati |
| `/pievienot/manuali` | S-05M Pievienot manuāli |
| `/pievienot/parskats` | S-07 Pārskats pirms saglabāšanas |
| `/abonements/[id]` | S-10 Detaļas, S-10D dzēšana |
| `/kalendars` | S-11 Kalendārs |
| `/statistika` | S-14 Statistika |
| `/iestatijumi` | S-12 Iestatījumi |

## Funkcionalitāte

- Lietotāja reģistrācija, pieteikšanās, paroles maiņa un atjaunošana
- Populāro pakalpojumu katalogs ar iepriekš definētiem tarifu plāniem
- Abonementu pievienošana no kataloga vai manuāli, rediģēšana un dzēšana ar apstiprinājumu
- Saraksts, kas sakārtots pēc tuvākā maksājuma, ar atlikušo dienu skaitu
- Kopsumma mēnesī un gadā (gada abonementi tiek pārrēķināti mēneša ekvivalentā)
- Bezmaksas izmēģinājuma atzīme: summa netiek ieskaitīta, kamēr izmēģinājums nav beidzies
- Maksājumu kalendārs un izdevumu sadalījums pa kategorijām
- Push paziņojumi pirms maksājuma ar konfigurējamu brīdinājuma laiku (1, 2, 3 dienas vai nedēļa)
- Bankas izraksta .csv imports ar apstiprināšanas sarakstu

## Darba process

- Atzaru nosaukumi, commit ziņojumi un pull request prasības: [CONTRIBUTING.md](CONTRIBUTING.md)
- Pabeigtības definīcija: [DEFINITION_OF_DONE.md](DEFINITION_OF_DONE.md)
- Iepriekšējais sprints: [docs/SPRINT-1.md](docs/SPRINT-1.md)
- Aktuālais sprints: [docs/SPRINT-2.md](docs/SPRINT-2.md)
- Aizpildītā sprinta kartīte: [docs/K5-sprinta-kartite.docx](docs/K5-sprinta-kartite.docx)
