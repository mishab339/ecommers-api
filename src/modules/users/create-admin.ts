import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { z } from 'zod';
import { connectDatabase } from '../../config/database';
import { env } from '../../config/env';
import { User } from './user.model';

async function createAdmin(): Promise<void> {
  const email = z.string().trim().toLowerCase().max(254).email().safeParse(process.argv[2]);
  if (!email.success) {
    console.error('Usage: npm run admin:create -- admin@example.com');
    process.exitCode = 1;
    return;
  }
  await connectDatabase(env.MONGODB_URI);
  const password = randomBytes(24).toString('base64url');
  await User.create({
    name: 'Administrator',
    email: email.data,
    role: 'admin',
    passwordHash: await bcrypt.hash(password, 12),
  });
  console.log('Admin created. Save this password securely. It is shown only once.');
  console.log(password);
}

createAdmin().catch(error => {
  console.error(error.code === 11000 ? 'Email already registered.' : 'Admin creation failed. Check MongoDB.');
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
