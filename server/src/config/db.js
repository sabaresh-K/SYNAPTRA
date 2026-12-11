import mongoose from 'mongoose';

const globalCache = globalThis.__cs01MongoCache || (globalThis.__cs01MongoCache = { conn: null, promise: null });

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cs01_enterprise_ops';
  mongoose.set('strictQuery', true);

  if (!globalCache.promise) {
    globalCache.promise = mongoose
      .connect(uri, {
        serverSelectionTimeoutMS: 5000,
        bufferCommands: false,
      })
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
