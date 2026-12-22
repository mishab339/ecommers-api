import { sendError } from "../../middleware/response";
import { validateRequest } from "../../middleware/validation";
import * as rules from "./auth.validation";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authorize } from "./middlewares/auth.middleware";
import * as authController from "./auth.controller";

export function authRoutes(secret: string): Router {
  const router = Router();
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, 429, "Too many attempts"),
  });

  router.post(
    "/register",
    limit,
    validateRequest((req) => rules.validateRegistration(req.body)),
    authController.register,
  );
  router.post(
    "/login",
    limit,
    validateRequest((req) => rules.validateLogin(req.body)),
    authController.login(secret),
  );
  router.post(
    "/refresh",
    limit,
    validateRequest((req) => rules.validateRefreshToken(req.body)),
    authController.refresh(secret),
  );
  router.post("/logout", authorize(secret), authController.logout);
  router.get("/me", authorize(secret), authController.getProfile);

  return router;
}
