# SubSet API

REST serveris lietotnei: autorizācija, abonementi un pakalpojumu katalogs.
Node.js + Express, dati PostgreSQL bāzē. Līgums ir aprakstīts
[docs/API.md](../docs/API.md).

## Palaišana

Vajadzīgs PostgreSQL. macOS ar Homebrew:

```bash
brew install postgresql@17
brew services start postgresql@17
createdb subset
```

Tad no repozitorija saknes:

```bash
npm run api:install            # atkarības serverim (express, pg)
cp server/.env.example server/.env
npm run api                    # migrācijas + serveris portā 4000
```

`server/.env` tiek nolasīts pats (Node `loadEnvFile`), tāpēc papildu karogi
komandrindā nav vajadzīgi. Fails ir `.gitignore` sarakstā un repozitorijā
nenonāk.

Serveris pie palaišanas pats izpilda neizpildītās migrācijas, tāpēc atsevišķa
komanda nav vajadzīga; ja to tomēr vajag atsevišķi — `npm run api:migrate`.

Lietotne pēc tam darbojas bez izmaiņām: `.env.local` jau norāda uz
`http://localhost:4000`, un tagad tur atbild īstais serveris, nevis testa.

## Testi

```bash
createdb subset_test
npm run test:server
```

Testi iet pret īstu datubāzi, nevis pret izliktiem objektiem: tieši datubāzes
uzvedība (unikalitāte, ārējās atslēgas, `numeric` tipi) ir tas, kas var salūzt.
Katrs testa fails strādā savā shēmā un to beigās nomet, tāpēc faili netraucē
viens otram un izstrādes dati netiek aizskarti.

Adresi var nomainīt ar `TEST_DATABASE_URL`.

## Struktūra

| Ceļš | Saturs |
| --- | --- |
| `index.js` | Ieejas punkts: migrācijas, klausīšanās, mierīga apstāšanās |
| `app.js` | Express lietotne, CORS, konfigurācija no vides mainīgajiem |
| `db/migrations/` | SQL migrācijas, izpildāmas augošā secībā |
| `db/migrate.js` | Migrāciju palaidējs (`schema_migrations` tabula) |
| `db/pool.js` | Savienojumu kopa un `numeric`/`date` tipu pārveidotāji |
| `db/users.js` | Lietotāji, sesijas, paroles atjaunošanas marķieri |
| `db/subscriptions.js` | Abonementu vaicājumi |
| `db/catalog.js` | Katalogs ar tarifu plāniem |
| `lib/passwords.js` | scrypt jaucējsummas un paroles prasības |
| `lib/tokens.js` | Nejauši marķieri un to jaucējsummas |
| `lib/validate.js` | Ievades pārbaude un atļauto lauku saraksts |
| `lib/errors.js` | Viens kļūdas tips un kopīgais kļūdu apstrādātājs |
| `lib/timezone.js` | Laika joslas: kad lietotājam ir pulksten 9 no rīta |
| `push/vapid.js` | VAPID atslēgas un sūtītājs |
| `push/scheduler.js` | Kam un kad jāsūta atgādinājums |
| `routes/` | Galapunkti: `auth`, `catalog`, `subscriptions`, `push`, `settings` |
| `tests/` | Vienībtesti un testi pret īstu datubāzi |

## Push paziņojumi

Tehniskā uzdevuma prasība (Must have 6): paziņojums telefonā precīzi 48 stundas
pirms maksājuma, ar pakalpojuma nosaukumu un precīzu summu. Tīmeklī nav API,
kas ieplānotu vietējo paziņojumu uz pēcrītdienu — `setTimeout` dzīvo tikai
tik ilgi, kamēr cilne ir atvērta. Tāpēc sūta serveris.

```bash
npx web-push generate-vapid-keys     # vienu reizi
# ieraksti abas atslēgas server/.env failā
```

Bez atslēgām serveris strādā tāpat, tikai paziņojumu galapunkti atbild ar
503 `PUSH-01`, un plānotājs netiek palaists. Tāpēc CI un izstrāde neprasa
nekādus noslēpumus.

Paziņojuma tekstu veido `lib/domain/alerts.js` — tas pats modulis, no kura to
ņem paziņojumu ekrāns. Otrs teksta variants nozīmētu, ka ekrānā un telefonā
agri vai vēlu rakstīs dažādi.

Laika josla nāk no ierīces un tiek glabāta kopā ar to. Bez tās serveris
nezinātu, kad lietotājam ir pulksten 9 no rīta: tas var stāvēt pavisam citā
joslā. Ja cilvēkam ir vairākas ierīces dažādās joslās, tiek ņemta pēdējā
redzētā — sūtīt vienu atgādinājumu divreiz dažādos laikos būtu sliktāk.

## Vides mainīgie

Skatīt [.env.example](.env.example). Noslēpumi repozitorijā netiek glabāti
(`DEFINITION_OF_DONE.md`, 5. punkts).

## Izvietošana

Serveris ir rakstīts tā, lai to varētu pacelt publiski: nekas nav iešūts kodā,
viss nāk no vides mainīgajiem.

- `PORT` nāk no vides: Render, Railway un Fly to uzliek paši.
- `DATABASE_URL` ar adresi ārpus `localhost` tiek atvērts ar TLS — mākoņa
  bāzes (Neon, Supabase) to prasa, lokālā to neprot.
- `NODE_ENV=production` prasa `ALLOWED_ORIGINS` un `APP_ORIGIN`. Bez tiem
  serveris atsakās palaisties, nevis klusi atbild jebkurai lapai.
- Migrācijas izpildās pašas pie palaišanas, tāpēc atsevišķs izvietošanas solis
  nav vajadzīgs.
- `GET /api/health` pārbauda arī datubāzi — to var likt par veselības pārbaudi.

CORS te ir par to, kura lapa drīkst izlasīt atbildi, nevis par aizsardzību:
pieprasījums bez `Origin` galvenes (mobilā lietotne, `curl`) tam nepakļaujas.
Aizsardzība ir marķieris.
