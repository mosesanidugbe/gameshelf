import 'dotenv/config';
import { createApp } from './app.js';
import pool from './db/pool.js';

const port = Number.parseInt(process.env.PORT, 10) || 3000;
const app = createApp();

const server = app.listen(port, () => {
  console.log(`GameShelf API listening on port ${port}`);
});

function shutdown() {
  server.close(async () => {
    try {
      await pool.end();
      process.exitCode = 0;
    } catch (error) {
      console.error('Error closing the database pool:', error);
      process.exitCode = 1;
    }
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
