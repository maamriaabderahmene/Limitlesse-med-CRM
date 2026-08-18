import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI!;

if (!MONGODB_URI) {
  throw new Error('Please define MONGODB_URI in .env.local');
}

const globalCache = global as { __mongoose?: { conn: mongoose.Connection | null; promise: Promise<mongoose.Connection> | null } };

if (!globalCache.__mongoose) {
  globalCache.__mongoose = { conn: null, promise: null };
}

const cached = globalCache.__mongoose;

export async function dbConnect(): Promise<mongoose.Connection> {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
    }).then(m => m.connection);
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
