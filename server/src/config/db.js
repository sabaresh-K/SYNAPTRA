import mongoose from 'mongoose';

const globalCache = globalThis.__cs01MongoCache || (globalThis.__cs01MongoCache = { conn: null, promise: null });

export function resolveMongoUri() {
  const raw = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || '';
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  if (cleaned) return cleaned;
  if (process.env.VERCEL) return '';
  return 'mongodb://127.0.0.1:27017/cs01_enterprise_ops';
}

function hasDatabaseInUri(uri) {
  const withoutQuery = uri.split('?')[0];
  const afterProtocol = withoutQuery.replace(/^mongodb(\+srv)?:\/\//i, '');
  const slashIdx = afterProtocol.indexOf('/');
  return slashIdx !== -1 && afterProtocol.slice(slashIdx + 1).trim().length > 0;
}

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  const uri = resolveMongoUri();
  if (!uri) {
    throw new Error(
      'MONGODB_URI is missing in Vercel Environment Variables. Add your MongoDB Atlas URI (mongodb+srv://...) in Vercel → Settings → Environment Variables and redeploy.'
    );
  }
  mongoose.set('strictQuery', true);

  if (!globalCache.promise) {
    const opts = {
      serverSelectionTimeoutMS: 10000,
      bufferCommands: false,
      ...(hasDatabaseInUri(uri) ? {} : { dbName: 'cs01_enterprise_ops' }),
    };
    globalCache.promise = mongoose
      .connect(uri, opts)
      .then((m) => {
        console.log(`[MongoDB] Connected to ${uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@')}`);
        globalCache.conn = m.connection;
        return m.connection;
      })
      .catch((err) => {
        globalCache.promise = null;
        throw err;
      });
  }

  return globalCache.promise;
}
