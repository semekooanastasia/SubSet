// Push abonementu, iestatījumu un nosūtītā uzskaites vaicājumi.

export function getSettings(pool, userId) {
  return pool
    .query(
      `select coalesce(reminder_days, 2)              as reminder_days,
              coalesce(notifications_enabled, false)  as notifications_enabled
         from users
         left join user_settings on user_settings.user_id = users.id
        where users.id = $1`,
      [userId],
    )
    .then(({ rows }) => ({
      // Jaunam kontam ieraksta vēl nav, un tad der noklusējums: 2 dienas,
      // paziņojumi izslēgti, kamēr cilvēks tos pats neieslēdz.
      reminderDays: rows[0]?.reminder_days ?? 2,
      notificationsEnabled: rows[0]?.notifications_enabled ?? false,
    }));
}

export function saveSettings(pool, userId, changes) {
  return pool
    .query(
      `insert into user_settings (user_id, reminder_days, notifications_enabled)
       values ($1, coalesce($2, 2), coalesce($3, false))
       on conflict (user_id) do update set
         reminder_days         = coalesce($2, user_settings.reminder_days),
         notifications_enabled = coalesce($3, user_settings.notifications_enabled),
         updated_at            = now()
       returning reminder_days, notifications_enabled`,
      [userId, changes.reminderDays ?? null, changes.notificationsEnabled ?? null],
    )
    .then(({ rows }) => ({
      reminderDays: rows[0].reminder_days,
      notificationsEnabled: rows[0].notifications_enabled,
    }));
}

// Ierīces pieteikšana. Ja tā pati adrese jau ir — ieraksts tiek pārrakstīts,
// nevis pievienots otrreiz; un ja uz šīs ierīces ir ienācis cits cilvēks,
// ieraksts pāriet viņam.
export function saveSubscription(pool, userId, { endpoint, p256dh, auth, timezone, userAgent }) {
  return pool
    .query(
      `insert into push_subscriptions (user_id, endpoint, p256dh, auth, timezone, user_agent)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (endpoint) do update set
         user_id      = excluded.user_id,
         p256dh       = excluded.p256dh,
         auth         = excluded.auth,
         timezone     = excluded.timezone,
         user_agent   = excluded.user_agent,
         last_seen_at = now()
       returning id`,
      [userId, endpoint, p256dh, auth, timezone, userAgent ?? null],
    )
    .then(({ rows }) => rows[0].id);
}

export function deleteSubscription(pool, userId, endpoint) {
  return pool
    .query('delete from push_subscriptions where user_id = $1 and endpoint = $2 returning id', [
      userId,
      endpoint,
    ])
    .then(({ rowCount }) => rowCount > 0);
}

// Adrese, kuru push pakalpojums atzinis par mirušu (404 vai 410). Tāda
// ierīce vairs nekad neatbildēs, tāpēc to nav vērts glabāt.
export function forgetEndpoint(pool, endpoint) {
  return pool.query('delete from push_subscriptions where endpoint = $1', [endpoint]);
}

export function listDevices(pool, userId) {
  return pool
    .query(
      `select id, endpoint, p256dh, auth, timezone
         from push_subscriptions
        where user_id = $1
        order by last_seen_at desc`,
      [userId],
    )
    .then(({ rows }) => rows);
}

// Visi, kam ir vismaz viena ierīce un ieslēgti paziņojumi.
//
// Laika josla tiek ņemta no pēdējās redzētās ierīces: ja cilvēkam ir telefons
// un dators dažādās joslās, pieņemam, ka viņš pats ir tur, kur pēdējoreiz
// bija. Sūtīt vienu atgādinājumu divreiz dažādos laikos būtu sliktāk.
export function listRecipients(pool) {
  return pool
    .query(
      `select users.id as user_id,
              coalesce(user_settings.reminder_days, 2) as reminder_days,
              (select timezone
                 from push_subscriptions
                where push_subscriptions.user_id = users.id
                order by last_seen_at desc
                limit 1) as timezone
         from users
         join user_settings on user_settings.user_id = users.id
        where user_settings.notifications_enabled
          and exists (select 1 from push_subscriptions
                       where push_subscriptions.user_id = users.id)`,
    )
    .then(({ rows }) =>
      rows.map((row) => ({
        userId: row.user_id,
        reminderDays: row.reminder_days,
        timezone: row.timezone,
      })),
    );
}

// Pieteikšanās uz sūtīšanu. Ieraksts tiek izveidots PIRMS sūtīšanas: ja divi
// plānotāja gājieni sanāk reizē, otrs neko neatdod un neko nesūta, tāpēc
// cilvēks nesaņem to pašu paziņojumu divreiz.
export function claimDelivery(pool, userId, alertId) {
  return pool
    .query(
      `insert into push_deliveries (user_id, alert_id)
       values ($1, $2)
       on conflict (user_id, alert_id) do nothing
       returning alert_id`,
      [userId, alertId],
    )
    .then(({ rowCount }) => rowCount > 0);
}

// Pieteikšanās atsaukšana, kad nosūtīt neizdevās pārejoša iemesla dēļ.
// Bez tās viens neveiksmīgs gājiens nozīmētu, ka paziņojums pazūd pavisam.
export function releaseDelivery(pool, userId, alertId) {
  return pool.query('delete from push_deliveries where user_id = $1 and alert_id = $2', [
    userId,
    alertId,
  ]);
}

// Vecie ieraksti tiek izmesti: tabula citādi aug mūžīgi, un maksājums, kas
// bija pirms 90 dienām, vairs nevar atkārtoties ar to pašu atslēgu.
export function pruneDeliveries(pool, days = 90) {
  return pool.query(
    `delete from push_deliveries where sent_at < now() - make_interval(days => $1)`,
    [days],
  );
}
