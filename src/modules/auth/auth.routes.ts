import { sendError } from "@/middleware/response";
import { validateRequest } from "@/middleware/validation";
import * as rules from "@/modules/auth/auth.validation";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authorize } from "@/modules/auth/middlewares/auth.middleware";
import * as authController from "@/modules/auth/auth.controller";

export function authRoutes(secret: string): Router {
  const router = Router();
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, 429, "Too many attempts"),
  });

  /**
   * @openapi
   * /auth/register:
   *   post:
   *     operationId: register
   *     tags:
   *       - auth
   *     summary: Register a customer
   *     description: "Access: Public"
   *     security: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: "#/components/schemas/Registration"
   *           example:
   *             name: Maya
   *             email: customer@example.com
   *             password: example-only
   *     responses:
   *       "201":
   *         description: Register a customer
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/Profile"
   *       "409":
   *         $ref: "#/components/responses/Conflict"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.post(
    "/register",
    limit,
    validateRequest((req) => rules.validateRegistration(req.body)),
    authController.register,
  );

  /**
   * @openapi
   * /auth/login:
   *   post:
   *     operationId: login
   *     tags:
   *       - auth
   *     summary: Start a seven-day session with a 15-minute access token
   *     description: "Access: Public"
   *     security: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: "#/components/schemas/Login"
   *           example:
   *             email: customer@example.com
   *             password: example-only
   *     responses:
   *       "200":
   *         description: Start a seven-day session with a 15-minute access token
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/Tokens"
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.post(
    "/login",
    limit,
    validateRequest((req) => rules.validateLogin(req.body)),
    authController.login(secret),
  );

  /**
   * @openapi
   * /auth/refresh:
   *   post:
   *     operationId: refresh
   *     tags:
   *       - auth
   *     summary: Exchange a one-use refresh token for a new pair
   *     description: "Access: Public"
   *     security: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: "#/components/schemas/RefreshToken"
   *     responses:
   *       "200":
   *         description: Exchange a one-use refresh token for a new pair
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/Tokens"
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.post(
    "/refresh",
    limit,
    validateRequest((req) => rules.validateRefreshToken(req.body)),
    authController.refresh(secret),
  );

  /**
   * @openapi
   * /auth/logout:
   *   post:
   *     operationId: logout
   *     tags:
   *       - auth
   *     summary: Revoke this session and both tokens
   *     description: "Access: Authenticated"
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       "204":
   *         description: Revoke this session and both tokens
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.post("/logout", authorize(secret), authController.logout);

  /**
   * @openapi
   * /auth/me:
   *   get:
   *     operationId: getProfile
   *     tags:
   *       - auth
   *     summary: Read your profile
   *     description: "Access: Authenticated"
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       "200":
   *         description: Read your profile
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/Profile"
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.get("/me", authorize(secret), authController.getProfile);

  return router;
}
