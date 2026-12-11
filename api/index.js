import app, { ensureInitialized } from '../server/src/app.js';

export default async function handler(req, res) {
  try {
    await ensureInitialized({ trainQuant: false });
    return app(req, res);
  } catch (err) {
    console.error('[Vercel API Init Error]', err);
    return res.status(500).json({
      error: 'Database initialization failed. Check MONGODB_URI and Atlas network access.',
      detail: err?.message || 'Unknown error',
    });
  }
}
