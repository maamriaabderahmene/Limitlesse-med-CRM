/**
 * Migration script: phoneNumber → phoneNumbers array
 *
 * Converts existing single-string phoneNumber fields to phoneNumbers arrays
 * in both Client and Business collections. Idempotent — safe to run multiple times.
 *
 * Run: npx tsx scripts/migrate-phone-to-array.ts
 */

import fs from 'fs';
import path from 'path';

// Load .env.local manually (dotenv not installed)
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

import connectDB from '../lib/db';
import mongoose from 'mongoose';

async function migrate() {
  await connectDB();
  const db = mongoose.connection.db;
  if (!db) {
    console.error('Failed to get DB connection');
    process.exit(1);
  }

  const clientCollection = db.collection('clients');
  const businessCollection = db.collection('businesses');

  // Drop old indexes FIRST (before migration, so $unset doesn't hit unique constraint)
  try { await clientCollection.dropIndex('phoneNumber_1'); console.log('Dropped Client phoneNumber_1 index'); } catch { console.log('Client phoneNumber_1 index already gone'); }
  try { await businessCollection.dropIndex('phoneNumber_1_wilayaCode_1'); console.log('Dropped Business compound index'); } catch { console.log('Business compound index already gone'); }
  try { await businessCollection.dropIndex('phoneNumber_1'); console.log('Dropped Business phoneNumber_1 index'); } catch { console.log('Business phoneNumber_1 index already gone'); }

  // Migrate clients
  const clientsToMigrate = await clientCollection.find({ phoneNumber: { $exists: true } }).toArray();
  let clientCount = 0;
  for (const client of clientsToMigrate) {
    const phone = client.phoneNumber as string;
    await clientCollection.updateOne(
      { _id: client._id },
      {
        $set: { phoneNumbers: phone ? [phone] : [] },
        $unset: { phoneNumber: '' },
      }
    );
    clientCount++;
  }
  console.log(`Migrated ${clientCount} clients`);

  // Migrate businesses
  const businessesToMigrate = await businessCollection.find({ phoneNumber: { $exists: true } }).toArray();
  let bizCount = 0;
  for (const business of businessesToMigrate) {
    const phone = business.phoneNumber as string;
    await businessCollection.updateOne(
      { _id: business._id },
      {
        $set: { phoneNumbers: phone ? [phone] : [] },
        $unset: { phoneNumber: '' },
      }
    );
    bizCount++;
  }
  console.log(`Migrated ${bizCount} businesses`);

  console.log('Migration complete');
  process.exit(0);
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
