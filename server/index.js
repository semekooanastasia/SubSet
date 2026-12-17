// Servera ieejas punkts. Pirms klausīšanās tiek izpildītas migrācijas: tad
// izvietošana ir viena komanda, un bāze nekad nav vecāka par kodu.

import { createApp, readConfig } from './app.js';
import { migrate } from './db/migrate.js';
import { createPool } from './db/pool.js';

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
