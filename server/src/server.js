require('dotenv').config();

const { createApp } = require('./app');
const pool = require('./db/pool');

const port = Number.parseInt(process.env.PORT, 10) || 3000;
const app = createApp();

const server = app.listen(port, () => {
  console.log(`GameShelf API listening on port ${port}`);
});

function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
