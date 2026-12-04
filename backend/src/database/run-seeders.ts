import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { DataSource } from 'typeorm';
import { runSeeders } from 'typeorm-extension';
import { dbConfig } from '../db.config.js';

// ESM has no __dirname
const __dirname = dirname(fileURLToPath(import.meta.url));

const dataSource = new DataSource({
  ...dbConfig(process.env),
  entities: [join(__dirname, '..', '**', '*.entity{.ts,.js}')],
});

try {
  await dataSource.initialize();
  await runSeeders(dataSource, {
    // Glob patterns need forward slashes: on Windows the backslashes join() gives read as escapes and match nothing
    seeds: [join(__dirname, 'seeds', '*.seed{.ts,.js}').replaceAll('\\', '/')],
  });
} finally {
  if (dataSource.isInitialized) await dataSource.destroy();
}
