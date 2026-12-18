# API līgums

Šis dokuments apraksta līgumu, pret kuru lietotne runā, un to, kas aiz tā stāv.

## Divi serveri, viens līgums

Lietotne nezina, ar kuru no tiem tā runā: adrese nāk no `NEXT_PUBLIC_API_URL`,
un pāreja ir vienas vērtības maiņa `.env.local` failā, nevis koda labojums.

| | `server/` | `mock-server/` |
| --- | --- | --- |
| Kam | Īstais serveris | Izstrāde, ekrāna stāvokļu demonstrācija, CI |
| Dati | PostgreSQL | Atmiņā, pazūd ar procesu |
| Paroles | scrypt jaucējsumma ar sāli | Atklātā tekstā `Map` objektā |
| Marķieris | 32 nejauši baiti, bāzē tikai sha256 | base64 no e-pasta |
| Abonementi | Katram kontam savi | Viens kopīgs saraksts visiem |
| Palaišana | `npm run api` | `npm run mock` |

Testa serveris netiek izmests: ar to lietotni var palaist bez datubāzes, un
scenāriji `empty`, `error` un `slow` ļauj parādīt ekrāna stāvokļus, ko uz īsta
servera sagaidīt nav ērti.

### Kāpēc līgums netika mainīts

Serveris tika rakstīts pret jau esošo līgumu, nevis otrādi. Lietotnes pusē
nemainījās neviena rinda — tikai `NEXT_PUBLIC_API_URL` vērtība. Tas bija 2.
sprinta lēmuma (`lib/api/` kā vienīgā vieta, kur notiek `fetch`) jēga, un
tieši to šī pāreja pārbaudīja.

## Bāze

- Adrese: `NEXT_PUBLIC_API_URL` (izstrādē `http://localhost:4000`)
- Formāts: JSON, `Content-Type: application/json; charset=utf-8`
- Galvenes katrā pieprasījumā: `Accept`, `X-Client: subset-web`, `Authorization: Bearer <marķieris>`
- Marķieris tiek saņemts no `/api/auth/login` vai `/register` un glabāts pārlūkā (`localStorage`)

## Galapunkti

| Metode | Ceļš | Atbilde | Autorizācija |
| --- | --- | --- | --- |
| `GET` | `/api/health` | `{ status, database, push }` | nav |
| `POST` | `/api/auth/check` | `{ exists }` | nav |
| `POST` | `/api/auth/register` | `{ token, user }`, 201 | nav |
| `POST` | `/api/auth/login` | `{ token, user }` | nav |
| `POST` | `/api/auth/logout` | 204, bez satura | jā |
| `POST` | `/api/auth/reset/request` | `{ sent, expiresInMinutes }` | nav |
| `POST` | `/api/auth/reset/confirm` | `{ token, user }` | nav |
| `PATCH` | `/api/auth/password` | `{ user }` | jā |
| `GET` | `/api/push/key` | `{ publicKey }` | nav |
| `POST` | `/api/push/subscriptions` | `{ id }`, 201 | jā |
| `DELETE` | `/api/push/subscriptions` | 204, bez satura | jā |
| `GET` | `/api/settings` | `{ reminderDays, notificationsEnabled }` | jā |
| `PATCH` | `/api/settings` | `{ reminderDays, notificationsEnabled }` | jā |
| `GET` | `/api/catalog` | `{ items: Service[] }` | jā |
| `GET` | `/api/subscriptions` | `{ items: Subscription[] }` | jā |
| `POST` | `/api/subscriptions` | `Subscription`, 201 | jā |
| `GET` | `/api/subscriptions/:id` | `Subscription` | jā |
| `PATCH` | `/api/subscriptions/:id` | `Subscription` | jā |
| `DELETE` | `/api/subscriptions/:id` | 204, bez satura | jā |

`POST /api/auth/logout` lietotnē pagaidām netiek izsaukts: poga "Sign out"
tikai iztīra pārlūka atmiņu, un serverī marķieris paliek derīgs līdz termiņa
beigām. Kamēr tas tā ir, izeja ir puslīdzeklis.

### User

```json
{ "email": "anna@piemers.lv", "name": "Anastasija", "hasPassword": true }
```

`name` nāk no reģistrācijas, nevis tiek izrēķināts no e-pasta. `hasPassword`
īstajā serverī ir vienmēr `true` (bez paroles kontu izveidot nevar), bet lauks
paliek: pēc tā iestatījumu ekrāns izvēlas "Change password" vai "Set password".

### Subscription

```json
{
  "id": "9fe4fc9c-d6d5-42c4-a539-a9929ceaa384",
  "catalogId": "spotify",
  "name": "Spotify",
  "planLabel": "Student",
  "amount": 7.99,
  "cycle": "monthly",
  "category": "Music",
  "nextPayment": "2027-03-15",
  "trialUntil": null,
  "amountAfterTrial": null
}
```

- `id`: uuid. Testa serverī tas bija `sub-1`, `sub-2` — pēc tāda numura varēja
  uzminēt kaimiņa ierakstu, tāpēc īstajā bāzē tas ir nejaušs
- `cycle`: `"monthly"` vai `"yearly"`
- `nextPayment`, `trialUntil`: datums formā `YYYY-MM-DD`
- `amount`: skaitlis eiro (bāzē `numeric(10,2)`, nevis peldošais punkts)
- `catalogId`: pēc tā lietotne izvēlas logotipu (`lib/domain/logos.js`); `null`
  nozīmē abonementu ārpus kataloga

Serveris pieņem tikai šos laukus. Viss cits pieprasījuma ķermenī tiek klusi
izmests: testa serveris pielēja ķermeni ierakstam virsū, un tā varēja pārrakstīt
arī abonementa īpašnieku.

### Service

```json
{
  "id": "spotify",
  "name": "Spotify",
  "category": "Music",
  "color": "#1DB954",
  "mark": "S",
  "cancelUrl": "https://www.spotify.com/account/subscription/",
  "plans": [{ "label": "Student", "amount": 7.99, "cycle": "monthly" }]
}
```

Katalogs glabājas tabulās `services` un `service_plans`; sākotnējie dati nāk no
migrācijas `002_kataloga_dati.sql`.

## Push paziņojumi

Tehniskā uzdevuma prasība (Must have 6): paziņojums telefonā precīzi 48 stundas
pirms maksājuma. Tīmeklī nav API, kas ieplānotu vietējo paziņojumu uz
pēcrītdienu, tāpēc to sūta serveris.

Ierīces pieteikšana — ķermenis ir tas, ko atdod pārlūka
`PushSubscription.toJSON()`, plus laika josla:

```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/...",
  "keys": { "p256dh": "...", "auth": "..." },
  "timezone": "Europe/Riga",
  "userAgent": "nav obligāts"
}
```

`timezone` ir obligāta un nāk no `Intl.DateTimeFormat().resolvedOptions().timeZone`.
Bez tās serveris nezina, kad lietotājam ir pulksten 9 no rīta — tas var stāvēt
citā joslā. Trūkstoša vai nepazīstama josla dod `422 VALID-01`. Agrāk tādā
gadījumā klusi stājās `Europe/Riga` un atbilde bija `201`: cilvēks ārpus
Latvijas saņemtu atgādinājumu nepareizā laikā un to nekad neuzzinātu.

Noņemšana: `DELETE /api/push/subscriptions` ar ķermeni `{ "endpoint": "..." }`.

Ziņa, kas nonāk pie `service worker`:

```json
{
  "alertId": "9fe4fc9c-...:2027-03-15",
  "subscriptionId": "9fe4fc9c-...",
  "kind": "charge",
  "title": "In 2 days: Netflix 13,99€",
  "body": "On Monday, Mar 15, 13,99€ will be charged for Netflix. Are you still using this service?",
  "url": "/abonements/9fe4fc9c-..."
}
```

`title` un `body` nāk no `lib/domain/alerts.js` — tā paša moduļa, no kura
tekstu ņem paziņojumu ekrāns. `kind` ir `charge` vai `trial`.

`reminderDays` pieņem tikai 1, 2, 3 vai 7 (tehniskajā uzdevumā atļautās
vērtības); noklusējums ir 2. Noformējums (`theme`) uz serveri nenonāk: tas ir
par ierīci, ne par kontu.

Bez VAPID atslēgām serveris strādā tāpat, tikai paziņojumu galapunkti atbild
ar 503 `PUSH-01`, un plānotājs netiek palaists.

## Kļūdas

Kļūdas atbildes ķermenis vienmēr ir vienāds:

```json
{ "error": { "code": "VALID-01", "message": "Name is required." } }
```

Lietotnē tas kļūst par `ApiError` ar laukiem `code`, `status`, `message`.
Ekrāni šķiro pēc `code`, nevis pēc teksta, tāpēc kods ir daļa no līguma.

| Kods | Statuss | Kad |
| --- | --- | --- |
| `NET-01` | 0 | Nav savienojuma ar serveri (`fetch` meta kļūdu) |
| `PARSE-01` | jebkurš | Atbilde nav derīgs JSON |
| `AUTH-01` | 401 | Trūkst marķiera, tas ir nederīgs vai tam beidzies termiņš |
| `AUTH-02` | 400 | Nederīgs e-pasta formāts |
| `AUTH-03` | 403 | Pašreizējā parole nesakrīt (paroles maiņa) |
| `AUTH-04` | 401 | Parole nesakrīt (ieeja) |
| `AUTH-05` | 409 | Konts ar šādu e-pastu jau ir |
| `AUTH-06` | 404 | Konta ar šādu e-pastu nav |
| `AUTH-07` | 410 | Atjaunošanas saite izlietota vai tai beidzies termiņš |
| `VALID-01` | 422 | Trūkst obligāta lauka vai tas ir nederīgs |
| `VALID-02` | 400 / 422 | Nederīgs JSON pieprasījumā; parole neatbilst prasībām |
| `VALID-03` | 422 | Jaunā parole sakrīt ar veco |
| `SUB-404` | 404 | Abonementa nav vai tas pieder citam kontam |
| `PUSH-01` | 503 | Serverī nav VAPID atslēgu, paziņojumi izslēgti |
| `SYNC-01` | 500 | Servera kļūda (testa serverī — scenārijs `error`) |
| `HTTP-<n>` | n | Atbilde bez sava koda |

`SUB-404` tiek atdots arī tad, ja abonements pastāv, bet pieder citam: 403
atbilde pateiktu, ka tāds identifikators sistēmā ir.

## Autorizācija

- **Paroles.** `scrypt` no `node:crypto` ar nejaušu sāli. Tas ir apzināta
  atkāpe no `docs/SPRINT-1.md` SP1-4, kur bija rakstīts "SHA-256 jaucējsumma ar
  nejaušu sāli (Web Crypto API)" pārlūkā: SHA-256 ir ātra ar nolūku, tāpēc
  zagtu jaucējsummu sarakstu ar to var pāršķirot ar vārdnīcu. `scrypt` ir
  apzināti lēna un prasa atmiņu. Turklāt pārbaude pārlūkā nav aizsardzība —
  pieprasījumu var nosūtīt arī bez lietotnes. Parametri (`N`, `r`, parametri (`N`, `r`,
  `p`) glabājas kopā ar jaucējsummu, tāpēc tos vēlāk var palielināt, nepiespiežot
  visus mainīt paroli. Prasības: vismaz 10 zīmes, vismaz viens cipars, ne no
  biežāko paroļu saraksta — tās pašas, ko rāda ekrāns, bet pārbaudītas serverī.
- **Sesijas.** Marķieris ir 32 nejauši baiti; datubāzē glabājas tikai tā sha256
  un derīguma termiņš (`SESSION_DAYS`, noklusējums 30 dienas).
- **Paroles maiņa** anulē pārējās sesijas, bet atstāj pašreizējo: citādi lietotne
  uzreiz pēc maiņas izkristu uz ieejas ekrāna.
- **Paroles atjaunošana** anulē visas sesijas. Marķieris der 30 minūtes un vienu
  reizi.
- **Atjaunošanas saite atbildē neatgriežas.** Testa serveris to atdeva kā
  `devLink`, un tas nozīmētu, ka svešu kontu var pārņemt ikviens, kas zina
  e-pastu. Īstais serveris izstrādē saiti izdrukā savā žurnālā; ražošanā
  (`NODE_ENV=production`) arī to nedara.

## Testa servera scenāriji

`MOCK_SCENARIO` maina visa testa servera uzvedību, lai ekrāna stāvokļus varētu
demonstrēt bez koda labošanas:

| Scenārijs | Uzvedība |
| --- | --- |
| `ok` | Normāla atbilde pēc 400 ms, pieci abonementi |
| `empty` | Abonementu saraksts tukšs |
| `error` | Visi ceļi, izņemot `/api/health`, atbild ar 500 `SYNC-01` |
| `slow` | Atbilde pēc 3000 ms |

## Kas vēl nav izdarīts

- **Pasts netiek sūtīts.** Paroles atjaunošanas saite nonāk servera žurnālā,
  nevis lietotāja pastkastē. Vajadzīgs pasta pakalpojums (piemēram, SMTP vai
  Resend) un vēstules sagatave.
- **Atgādinājuma iestatījums tagad ir uz servera.** Tehniskajā uzdevumā rakstīts,
  ka tas glabājas lokālajā atmiņā; tas bija rakstīts par vietējiem paziņojumiem.
  Sūta serveris, tāpēc serverim tas ir jāzina. Lietotnē `lib/settings.js`
  joprojām glabā noformējumu — tas tiešām ir par ierīci.
- **Paziņojuma teksts ir angliski**, tāpat kā visa saskarne. Tehniskajā uzdevumā
  piemērs ir latviski ("Pēc 2 dienām tiks ieturēti 12.99 € par Netflix").
  Teksts nāk no `lib/domain/alerts.js`, tāpēc valodu maina vienā vietā.
  Valoda ir izvēlēta apzināti: piemērs tehniskajā uzdevumā rādīja formātu —
  pakalpojuma nosaukums, laiks un precīza summa —, nevis valodu, un tas pats
  teksts ir redzams paziņojumu ekrānā.
- **"Lokālie paziņojumi" vairs nav lokāli.** Tehniskajā uzdevumā un sprintos
  tā sauktos paziņojumus tagad sūta serveris ar Web Push. Pati prasība —
  paziņojums pienāk arī ar aizvērtu lietotni — tiek izpildīta pat labāk nekā
  ar pārlūka taimeri. Pēc lēmuma vārds dokumentos paliek nemainīts: tos
  rakstīja pirms šī risinājuma, un pārrakstīt tos ar atpakaļejošu datumu
  nozīmētu noslēpt atkāpi, nevis to nosaukt.
- **Plānotājs griežas servera procesā.** Vienam serverim ar to pietiek. Ja to
  kādreiz palaidīs vairākās kopijās, `push_deliveries` neļaus sūtīt divreiz,
  bet pats gājiens notiks katrā kopijā.
- **iOS rāda tīmekļa paziņojumus tikai tad, ja lietotne ir uzlikta uz sākuma
  ekrāna** (iOS 16.4+). Android tie strādā arī pārlūkā.
- **Mēģinājumu skaits nav ierobežots.** Paroli var minēt bez gala. Vajadzīga
  skaitīšana pēc e-pasta un pēc adreses, ar aizturi pēc dažiem mēģinājumiem.
- **Izeja lietotnē neanulē marķieri.** Galapunkts ir, bet ekrāns to nesauc.
- **Pēc ieejas atbildes var uzzināt, vai e-pasts ir reģistrēts** (`AUTH-06` pret
  `AUTH-04`). Lietotne to izmanto — nezināmu adresi tā aizved uz reģistrāciju,
  — tāpēc mainīt vajadzētu abus galus reizē.
- **Bankas izraksts tiek lasīts lietotnē.** Īsts datu avots būtu PSD2 caur
  licencētu AISP starpnieku; tas prasa līgumu un ir ārpus šī darba apjoma.
