import type { RequestHandler } from "express";
import { sendSuccess } from "@/middleware/response";
import * as authService from "@/modules/auth/auth.service";

export const register: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const user = await authService.register(input);
  sendSuccess(res, { user }, 201);
};

export const login =
  (secret: string): RequestHandler =>
  async (_req, res) => {
    const { input } = res.locals;
    const data = await authService.login(input, secret);
    sendSuccess(res, data);
  };

export const refresh =
  (secret: string): RequestHandler =>
  async (_req, res) => {
    const { input } = res.locals;
    const data = await authService.refreshSession(input.refreshToken, secret);
    sendSuccess(res, data);
  };

export const logout: RequestHandler = async (_req, res) => {
  await authService.endSession(res.locals.sessionId);
  res.status(204).end();
};

export const getProfile: RequestHandler = (_req, res) => {
  const user = res.locals.user;
  sendSuccess(res, { user });
};
