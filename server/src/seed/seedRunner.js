import 'dotenv/config';
import { connectDB } from '../config/db.js';
import { resetAndSeedDatabase } from './seedData.js';

async function run() {
  await connectDB();
  const stats = await resetAndSeedDatabase();
  console.log('[Seed] Completed successfully:', stats);
  process.exit(0);
}

run().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
