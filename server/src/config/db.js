import mongoose from 'mongoose';
import { isBlobDbActive, resolveConfiguredMongoUri, syncBlobState } from './blobStore.js';

const globalCache = globalThis.__cs01MongoCache || (globalThis.__cs01MongoCache = { conn: null, promise: null });

export function resolveMongoUri() {
  return resolveConfiguredMongoUri();
}

function hasDatabaseInUri(uri) {
  const withoutQuery = uri.split('?')[0];
  const afterProtocol = withoutQuery.replace(/^mongodb(\+srv)?:\/\//i, '');
  const slashIdx = afterProtocol.indexOf('/');
  return slashIdx !== -1 && afterProtocol.slice(slashIdx + 1).trim().length > 0;
}

export async function connectDB() {
  if (isBlobDbActive()) {
    await syncBlobState();
    return { mode: 'vercel-blob' };
  }
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  const uri = resolveMongoUri();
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
