// Abonementu vaicājumi. Katrā no tiem ir `user_id`: svešu abonementu nevar
// ne ieraudzīt, ne izlabot, ne izdzēst arī tad, ja identifikators ir zināms.

// Datubāzes rinda -> līguma forma. Kolonnas ir ar apakšsvītrām, lietotne
// gaida camelCase, un pārtulkot to vienā vietā ir drošāk nekā katrā vaicājumā.
export function toApi(row) {
  return {
    id: row.id,
    catalogId: row.catalog_id,
    name: row.name,
    planLabel: row.plan_label,
    amount: row.amount,
    cycle: row.cycle,
    category: row.category,
    nextPayment: row.next_payment,
    trialUntil: row.trial_until,
    amountAfterTrial: row.amount_after_trial,
  };
}

// Saraksts ir sakārtots pēc tuvākā maksājuma — tādā secībā to rāda sākuma
// ekrāns, un šķirot to vēlreiz lietotnē nav jēgas.
export function listSubscriptions(pool, userId) {
  return pool
    .query(
      `select * from subscriptions
        where user_id = $1
        order by next_payment asc, name asc`,
      [userId],
    )
    .then(({ rows }) => rows.map(toApi));
}

export function findSubscription(pool, userId, id) {
  return pool
    .query('select * from subscriptions where user_id = $1 and id = $2', [userId, id])
    .then(({ rows }) => (rows[0] ? toApi(rows[0]) : null));
}

export function insertSubscription(pool, userId, value) {
  return pool
    .query(
      `insert into subscriptions
         (user_id, catalog_id, name, plan_label, amount, cycle,
          category, next_payment, trial_until, amount_after_trial)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       returning *`,
      [
        userId,
        value.catalogId,
        value.name,
        value.planLabel,
        value.amount,
        value.cycle,
        value.category,
        value.nextPayment,
        value.trialUntil,
        value.amountAfterTrial,
      ],
    )
    .then(({ rows }) => toApi(rows[0]));
}

// Kolonnu nosaukumi tiem laukiem, ko drīkst mainīt. Vaicājums tiek salikts no
// šī saraksta, nevis no klienta atslēgām: vērtības aiziet kā parametri, un
// kolonnas nosaukums nekad nenāk no pieprasījuma.
const COLUMNS = {
  catalogId: 'catalog_id',
  name: 'name',
  planLabel: 'plan_label',
  amount: 'amount',
  cycle: 'cycle',
  category: 'category',
  nextPayment: 'next_payment',
  trialUntil: 'trial_until',
  amountAfterTrial: 'amount_after_trial',
};

export function updateSubscription(pool, userId, id, value) {
  const entries = Object.entries(value).filter(([field]) => field in COLUMNS);
  if (entries.length === 0) return findSubscription(pool, userId, id);

  const assignments = entries.map(([field], index) => `${COLUMNS[field]} = $${index + 3}`);
  const params = entries.map(([, v]) => v);

  return pool
    .query(
      `update subscriptions
          set ${assignments.join(', ')}, updated_at = now()
        where user_id = $1 and id = $2
        returning *`,
      [userId, id, ...params],
    )
    .then(({ rows }) => (rows[0] ? toApi(rows[0]) : null));
}

export function deleteSubscription(pool, userId, id) {
  return pool
    .query('delete from subscriptions where user_id = $1 and id = $2 returning id', [userId, id])
    .then(({ rowCount }) => rowCount > 0);
}
