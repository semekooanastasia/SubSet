import pg from 'pg';

// PostgreSQL atdod `numeric` kā tekstu, lai nepazustu precizitāte. Lietotne
// gaida skaitli (`amount: 7.99`, nevis `"7.99"`), tāpēc pārveidojums notiek
// vienā vietā — citādi tas aizmirstas tieši tajā vaicājumā, kur tas svarīgs.
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (value) =>
  value === null ? null : Number(value),
);

// `date` pēc noklusējuma kļūst par JavaScript Date objektu vietējā laika joslā,
// un no tā datums var pārlēkt par dienu. Līgumā datums ir teksts "YYYY-MM-DD",
// tāpēc tas tiek atdots tieši tāds, kāds ir bāzē.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

export function createPool(connectionString = process.env.DATABASE_URL, extra = {}) {
  if (!connectionString) {
    throw new Error('Nav norādīts DATABASE_URL. Skatīt server/.env.example.');
  }
  return new pg.Pool({
    connectionString,
    // Mākoņa bāzes (Neon, Supabase) prasa TLS, lokālā to neprot. Izvēli nosaka
    // adrese, nevis atsevišķs mainīgais, ko viegli aizmirst uzlikt.
    ssl: /\b(localhost|127\.0\.0\.1)\b/.test(connectionString)
      ? false
      : { rejectUnauthorized: false },
    max: Number(process.env.DB_POOL_MAX || 10),
    ...extra,
  });
}

// Vairākas darbības vienā darījumā: ja kaut kas izgāžas, netiek saglabāts nekas.
export async function withTransaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
