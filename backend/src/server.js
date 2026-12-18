const env = require('./config/env');
const prisma = require('./config/db');
const app = require('./app');

const server = app.listen(env.port, () => {
  console.log(`[server] ProjectPulse API listening on :${env.port} (${env.nodeEnv})`);
});

async function shutdown(signal) {
  console.log(`[server] ${signal} received, shutting down...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => console.error('[server] Unhandled rejection:', err));
