import app, { ensureInitialized } from '../server/src/app.js';

export default async function handler(req, res) {
  const isHealthCheck = req.url === '/api/health' || req.url === '/health';
  try {
    await ensureInitialized({ trainQuant: false });
    return app(req, res);
  } catch (err) {
    console.error('[Vercel API Init Error]', err);
    if (isHealthCheck) {
      return res.status(200).json({
        status: 'degraded',
        service: 'cs01-enterprise-ops-server',
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
        mongoConfigured: Boolean(process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL),
        database: 'disconnected',
        error: err?.message || 'Database initialization failed',
      });
    }
    return res.status(500).json({
      error: err?.message || 'Database initialization failed. Check MONGODB_URI and Atlas network access.',
      detail: err?.message || 'Unknown error',
    });
  }
}
