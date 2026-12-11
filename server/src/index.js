import app, { ensureInitialized } from './app.js';

const PORT = Number(process.env.PORT || 5050);

async function bootstrap() {
  await ensureInitialized({ trainQuant: true });
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`[Server] CS-01 Express Control Tower running on http://127.0.0.1:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('[Bootstrap Failed]', err);
  process.exit(1);
});
