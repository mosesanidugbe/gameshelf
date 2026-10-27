import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, test } from 'node:test';
import { runMigrations } from '../src/db/migrate.js';

const temporaryDirs = [];

async function createMigrations(files) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gameshelf-migrations-'));
  temporaryDirs.push(dir);
  for (const [name, sql] of Object.entries(files)) {
    await writeFile(path.join(dir, name), sql);
  }
  return dir;
}

function fakeDatabase({ alreadyApplied = [], failOnSql = null } = {}) {
  const queries = [];
  const applied = new Set(alreadyApplied);
  let released = false;

  return {
    queries,
    get released() { return released; },
    async connect() {
      return {
        async query(sql, params = []) {
          queries.push({ sql, params });
          if (failOnSql && sql === failOnSql) throw new Error('simulated SQL error');
          if (sql === 'SELECT name FROM schema_migrations') {
            return { rows: [...applied].map((name) => ({ name })) };
          }
          if (sql.startsWith('INSERT INTO schema_migrations')) {
            applied.add(params[0]);
          }
          return { rows: [] };
        },
        release() { released = true; },
      };
    },
  };
}

afterEach(async () => {
  await Promise.all(temporaryDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

test('applies SQL migrations in filename order and records them', async () => {
  const migrationsDir = await createMigrations({
    '002_second.sql': 'SELECT 2;',
    '001_first.sql': 'SELECT 1;',
    'notes.txt': 'not a migration',
  });
  const database = fakeDatabase();

  const applied = await runMigrations({ database, migrationsDir });

  assert.deepEqual(applied, ['001_first.sql', '002_second.sql']);
  const sqlCalls = database.queries.map(({ sql }) => sql);
  assert.ok(sqlCalls.indexOf('SELECT 1;') < sqlCalls.indexOf('SELECT 2;'));
  assert.equal(sqlCalls.filter((sql) => sql === 'COMMIT').length, 2);
  assert.equal(database.released, true);
});

test('skips migrations already recorded in the database', async () => {
  const migrationsDir = await createMigrations({ '001_first.sql': 'SELECT 1;' });
  const database = fakeDatabase({ alreadyApplied: ['001_first.sql'] });

  assert.deepEqual(await runMigrations({ database, migrationsDir }), []);
  assert.equal(database.queries.some(({ sql }) => sql === 'SELECT 1;'), false);
});

test('rolls back a failed migration and releases the client', async () => {
  const migrationsDir = await createMigrations({ '001_broken.sql': 'SELECT broken;' });
  const database = fakeDatabase({ failOnSql: 'SELECT broken;' });

  await assert.rejects(runMigrations({ database, migrationsDir }), /Migration 001_broken.sql failed/);
  assert.ok(database.queries.some(({ sql }) => sql === 'ROLLBACK'));
  assert.equal(database.queries.some(({ sql }) => sql === 'COMMIT'), false);
  assert.equal(database.released, true);
});
