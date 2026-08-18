import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { genUserId } from '../lib/utils/idGen';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://dimahania6666_db_user:359MJwbueTdOvzKw@cluster0.s8omxz1.mongodb.net/?appName=Cluster0';

async function seed() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
  console.log('Connected to MongoDB');

  const usersCollection = mongoose.connection.collection('users');

  const adminEmail = 'admin@limitlessemed.com';
  const adminPassword = 'LimitlesseMed2026!';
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
    console.log('Admin user password reset: admin@limitlessemed.com / LimitlesseMed2026!');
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

    console.log('Admin user created: admin@limitlessemed.com/ LimitlesseMed2026!');
  } 
  await mongoose.disconnect();
}

seed().catch(console.error);







//                //////////////////// /////////////