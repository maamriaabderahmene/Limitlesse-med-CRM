import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { genUserId } from '../lib/utils/idGen';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://biztrackcrm_db_user:QSzxMKyivbueQHbm@ac-lli7rao-shard-00-00.uuubj21.mongodb.net:27017,ac-lli7rao-shard-00-01.uuubj21.mongodb.net:27017,ac-lli7rao-shard-00-02.uuubj21.mongodb.net:27017/biztrack_db?replicaSet=atlas-oix5vr-shard-0&authSource=admin&retryWrites=true&w=majority&ssl=true&appName=Biztrackcrm';

async function seed() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
  console.log('Connected to MongoDB');

  const usersCollection = mongoose.connection.collection('users');

  const adminEmail = 'admin@mmpharma.com';
  const adminPassword = 'MMPharma2026!';
  const hashedPassword = await bcrypt.hash(adminPassword, 12);
  const now = new Date();

  const existing = await usersCollection.findOne({ email: adminEmail });
  if (existing) {
    await usersCollection.updateOne(
      { _id: existing._id },
      {
        $set: {
          password: hashedPassword,
          isActive: true,
          updatedAt: now,
        },
      }
    );
    console.log('Admin user password reset: admin@mmpharma.com / MMPharma2026!');
  } else {
    await usersCollection.insertOne({
      userId: genUserId(),
      username: 'admin',
      email: adminEmail,
      password: hashedPassword,
      fullName: 'Administrateur Système',
      role: 'ADMIN',
      isActive: true,
      wilayaScope: [],
      isPresent: false,
      currentSessionId: null,
      lastActionAt: null,
      createdAt: now,
      updatedAt: now,
    });

    console.log('Admin user created: admin@mmpharma.com/ MMPharma2026!');
  } 
  await mongoose.disconnect();
}

seed().catch(console.error);







//                //////////////////// /////////////