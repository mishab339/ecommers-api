import { logger } from "@/config/logger";
import { env } from "@/config/env";
import { connectDatabase, disconnectDatabase } from "@/config/database";
import { createApp } from "@/app";

async function start(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);

  const server = createApp(env.JWT_SECRET, env.CORS_ORIGINS).listen(
    env.PORT,
    () => {
      logger.info({ port: env.PORT }, "API listening");
    },
  );

  function shutdown(): void {
    server.close(() => void disconnectDatabase());
  }

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

start().catch(async () => {
  logger.fatal(
    "Startup failed. Check MongoDB connectivity, credentials and indexes.",
  );
  await disconnectDatabase();
  process.exitCode = 1;
});
