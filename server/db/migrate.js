// Migrāciju palaidējs. Katrs `db/migrations/*.sql` tiek izpildīts vienu reizi
// un augošā secībā pēc faila nosaukuma; izpildītie tiek pierakstīti tabulā
// `schema_migrations`. Katra migrācija iet savā darījumā: ja tā izgāžas
// pa vidu, bāzē nepaliek pusi uzbūvēta shēma.

import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool, withTransaction } from './pool.js';

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), 'migrations');

async function migrationFiles() {
  const entries = await readdir(MIGRATIONS_DIR);
  return entries.filter((name) => name.endsWith('.sql')).sort();
}

export async function migrate(pool, { log = () => {} } = {}) {
  await pool.query(`
    create table if not exists schema_migrations (
      name       text        primary key,
      applied_at timestamptz not null default now()
    )
  `);

  const { rows } = await pool.query('select name from schema_migrations');
  const applied = new Set(rows.map((row) => row.name));
  const files = await migrationFiles();
  const pending = files.filter((name) => !applied.has(name));

  for (const name of pending) {
    const sql = await readFile(join(MIGRATIONS_DIR, name), 'utf8');
    await withTransaction(pool, async (client) => {
      await client.query(sql);
      await client.query('insert into schema_migrations (name) values ($1)', [name]);
    });
    log(`migrācija izpildīta: ${name}`);
  }

  return pending;
}

// Palaista tieši (`npm run migrate`) — izpilda migrācijas un aizver savienojumu.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pool = createPool();
  try {
    const pending = await migrate(pool, { log: (line) => console.log(line) });
    console.log(pending.length ? `Izpildītas ${pending.length} migrācijas.` : 'Bāze jau ir aktuāla.');
  } catch (error) {
    console.error('Migrācija neizdevās:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
