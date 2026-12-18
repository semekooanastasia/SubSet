-- Push paziņojumi: ierīču abonementi, lietotāja iestatījumi un jau nosūtītā
-- uzskaite.
--
-- Kāpēc tas vispār ir uz servera: tīmeklī nav API, kas ieplānotu vietējo
-- paziņojumu uz pēcrītdienu. `setTimeout` dzīvo tikai tik ilgi, kamēr cilne
-- ir atvērta, un `service worker` pats pēc taimera nepamostas. Vienīgais
-- ceļš, kas tiešām nostrādā ar aizvērtu cilni, ir Web Push: serveris
-- īstajā brīdī nosūta ziņu, un worker to parāda.

-- Cik dienas pirms maksājuma brīdināt. Tehniskajā uzdevumā atļautās vērtības
-- ir 1, 2, 3 vai nedēļa; noklusējums ir 2 (prasība: precīzi 48 stundas).
-- Līdz šim tas glabājās pārlūkā (`lib/settings.js`), bet sūta serveris, tāpēc
-- serverim tas ir jāzina. Noformējums (`theme`) te nenonāk: tas ir par ierīci.
create table user_settings (
  user_id               uuid        primary key references users(id) on delete cascade,
  reminder_days         integer     not null default 2 check (reminder_days in (1, 2, 3, 7)),
  notifications_enabled boolean     not null default false,
  updated_at            timestamptz not null default now()
);

-- Viena ierīce — viens ieraksts. Cilvēkam to var būt vairākas (telefons,
-- dators), un katrai ir sava adrese un savas atslēgas.
create table push_subscriptions (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references users(id) on delete cascade,
  -- Adrese ir unikāla globāli: ja uz vienas ierīces ieiet cits cilvēks,
  -- ieraksts pāriet viņam, nevis paliek diviem uzreiz.
  endpoint     text        not null unique,
  p256dh       text        not null,
  auth         text        not null,
  -- Laika josla nāk no ierīces. Bez tās serveris nezina, kad lietotājam ir
  -- pulksten 9 no rīta: `reminderTime` lietotnē rēķina pēc ierīces laika,
  -- un serverim ir pavisam cita josla.
  timezone     text        not null default 'Europe/Riga',
  user_agent   text,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index push_subscriptions_user_id_idx on push_subscriptions (user_id);

-- Kas jau ir nosūtīts. Bez šī katra plānotāja palaišana sūtītu to pašu
-- atgādinājumu no jauna. Atslēga ir tā pati, ko veido `lib/domain/alerts.js`
-- (`<abonementa id>:<datums>`), tāpēc ekrāns un pasta sūtītājs runā par vienu.
create table push_deliveries (
  user_id  uuid        not null references users(id) on delete cascade,
  alert_id text        not null,
  sent_at  timestamptz not null default now(),
  primary key (user_id, alert_id)
);

create index push_deliveries_sent_at_idx on push_deliveries (sent_at);
