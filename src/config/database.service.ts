import { logger } from "./logger";
import { Session } from "../modules/auth/session.model";
import { Order } from "../modules/orders/order.model";
import { Product } from "../modules/products/product.model";
import mongoose from "mongoose";
import { User } from "../modules/users/user.model";

export async function connectDatabase(uri: string): Promise<void> {
  logger.debug("Connecting to MongoDB");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  // await Promise.all([Session.init(), User.init(), Product.init(), Order.init()]);
  // Initializes indexes for all registered models without importing each module here
  const models = Object.values(mongoose.models);
  await Promise.all(models.map((model) => model.init()));
  logger.info("Database ready");
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  logger.info("Database disconnected");
}
