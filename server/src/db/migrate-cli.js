import 'dotenv/config';
import pool from './pool.js';
import { runMigrations } from './migrate.js';

try {
  const applied = await runMigrations();
  if (applied.length === 0) {
    console.log('Database schema is already up to date.');
  } else {
    console.log(`Applied migrations: ${applied.join(', ')}`);
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
