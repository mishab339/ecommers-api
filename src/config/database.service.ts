import { migrateLegacyCatalog } from '@/modules/categories/category.service';
import { logger } from "./logger";
import mongoose from "mongoose";


export async function connectDatabase(uri: string): Promise<void> {
  logger.debug("Connecting to MongoDB");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  const models = Object.values(mongoose.models);
  await Promise.all(models.map((model) => model.init()));
  await migrateLegacyCatalog();
  logger.info("Database ready");
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  logger.info("Database disconnected");
}
