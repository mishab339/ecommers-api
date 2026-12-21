import mongoose from 'mongoose';
import { env } from './config/env';
import { connectDatabase } from './config/database';
import { createApp } from './app';

async function start(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);
  const server = createApp(env.JWT_SECRET, env.CORS_ORIGINS).listen(env.PORT, () => {
    console.log(`RioLabs API listening on port ${env.PORT}`);
  });

  function shutdown(): void {
    server.close(() => void mongoose.disconnect());
  }

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

start().catch(async () => {
  console.error('Startup failed. Check MongoDB connectivity, credentials and indexes.');
  await mongoose.disconnect();
  process.exitCode = 1;
});
