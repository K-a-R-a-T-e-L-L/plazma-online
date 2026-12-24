import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { runDatabaseTask } from './database';

const directory = join(__dirname, '../../migrations');

void runDatabaseTask(async (client) => {
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  const result = await client.query<{ name: string }>('SELECT name FROM schema_migrations');
  const applied = new Set(result.rows.map((row) => row.name));
  const files = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
  for (const name of files) {
    if (applied.has(name)) continue;
    await client.query(await readFile(join(directory, name), 'utf8'));
    await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
    console.log('Applied', name);
  }
}).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
