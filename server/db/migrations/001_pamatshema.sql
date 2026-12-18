-- Pamatshēma: lietotāji, sesijas, paroles atjaunošana un abonementi.
--
-- Identifikatori ir uuid, nevis augoši skaitļi: pēc sveša abonementa numura
-- tad nevar uzminēt kaimiņa ierakstu. `gen_random_uuid()` ir pašā PostgreSQL
-- kopš 13. versijas, tāpēc papildu paplašinājums nav vajadzīgs.

create table users (
  id            uuid primary key default gen_random_uuid(),
  -- E-pasts tiek glabāts ar mazajiem burtiem: lietotājam "Anna@..." un
  -- "anna@..." ir viens un tas pats konts.
  email         text        not null unique,
  name          text        not null,
  -- Parole nekad netiek glabāta pati: te ir scrypt jaucējsumma ar sāli.
  password_hash text        not null,
  created_at    timestamptz not null default now()
);

-- Sesija = nejaušs marķieris ar derīguma termiņu. Datubāzē glabājas tikai
-- marķiera sha256, nevis tas pats: no datubāzes noplūdes nevar iziet sesijās.
create table sessions (
  token_hash text        primary key,
  user_id    uuid        not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index sessions_user_id_idx on sessions (user_id);

-- Paroles atjaunošanas marķieri. Der vienu reizi: pēc izmantošanas tiek
-- atzīmēts `used_at`, un tas pats marķieris vairs nestrādā.
create table password_resets (
  token_hash text        primary key,
  user_id    uuid        not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at    timestamptz
);

create index password_resets_user_id_idx on password_resets (user_id);

-- Populāro pakalpojumu katalogs.
create table services (
  id         text    primary key,
  name       text    not null,
  category   text    not null,
  color      text    not null,
  mark       text    not null default '',
  cancel_url text,
  sort_order integer not null default 0
);

-- Tarifu plāni. Atsevišķa tabula, nevis json kolonna: plānu saraksts ir
-- īsts saraksts, un pēc tā var meklēt un kārtot ar parastu SQL.
create table service_plans (
  id         bigserial      primary key,
  service_id text           not null references services(id) on delete cascade,
  label      text           not null,
  amount     numeric(10, 2) not null,
  cycle      text           not null check (cycle in ('monthly', 'yearly')),
  sort_order integer        not null default 0
);

create index service_plans_service_id_idx on service_plans (service_id, sort_order);

-- Abonementi. Katrs pieder vienam lietotājam; sveši netiek rādīti un
-- netiek atrasti arī pēc tieša identifikatora.
create table subscriptions (
  id                 uuid           primary key default gen_random_uuid(),
  user_id            uuid           not null references users(id) on delete cascade,
  -- Katalogā var nebūt: sporta klubs vai cits pakalpojums ārpus saraksta.
  -- Ja ieraksts no kataloga pazūd, abonements paliek, tikai bez logotipa.
  catalog_id         text           references services(id) on delete set null,
  name               text           not null,
  plan_label         text           not null default '',
  -- Nauda ir numeric, nevis float: 0.1 + 0.2 šeit ir tieši 0.30.
  amount             numeric(10, 2) not null,
  cycle              text           not null default 'monthly'
                       check (cycle in ('monthly', 'yearly')),
  category           text           not null default 'Other',
  next_payment       date           not null,
  -- Bezmaksas izmēģinājums: kamēr tas nav beidzies, summa netiek ieskaitīta,
  -- un pēc tam sāk darboties `amount_after_trial`.
  trial_until        date,
  amount_after_trial numeric(10, 2),
  created_at         timestamptz    not null default now(),
  updated_at         timestamptz    not null default now()
);

-- Saraksts vienmēr tiek lasīts pēc lietotāja un kārtots pēc tuvākā maksājuma.
create index subscriptions_user_next_payment_idx
  on subscriptions (user_id, next_payment);
