// Servera ieejas punkts. Pirms klausīšanās tiek izpildītas migrācijas: tad
// izvietošana ir viena komanda, un bāze nekad nav vecāka par kodu.

import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp, readConfig } from './app.js';
import { migrate } from './db/migrate.js';
import { createPool } from './db/pool.js';

// `.env` tiek nolasīts, ja tas ir blakus. Node to prot pats (`loadEnvFile`),
// tāpēc `dotenv` nav vajadzīgs. Bez šī `npm start` pēc `.env.example`
// nokopēšanas joprojām kristu ar "Nav norādīts DATABASE_URL", un instrukcija
// README failā būtu meli.
//
// Mākonī faila nav: tur mainīgos uzliek izvietošanas vide, un tie jau ir vidē.
const envFile = join(dirname(fileURLToPath(import.meta.url)), '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
  console.log('Nolasīts server/.env');
}

const config = readConfig();
const pool = createPool();

try {
  const pending = await migrate(pool, { log: (line) => console.log(line) });
  if (pending.length === 0) console.log('Datubāzes shēma ir aktuāla.');
} catch (error) {
  console.error('Neizdevās sagatavot datubāzi:', error.message);
  await pool.end();
  process.exit(1);
}

const server = createApp(pool, config).listen(config.port, () => {
  console.log(`SubSet API: http://localhost:${config.port}`);
});

// Izvietošanas vide apstādina procesu ar SIGTERM. Savienojumi tiek aizvērti
// mierīgi, lai pusē pārtraukts vaicājums nepaliktu karājoties.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  });
}
