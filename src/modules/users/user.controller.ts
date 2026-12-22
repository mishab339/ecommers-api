import type { RequestHandler } from 'express';
import { sendSuccess } from '@/middleware/response';
import * as userService from '@/modules/users/user.service';

export const listUsers: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const data = await userService.listUsers(input);
  sendSuccess(res, data);
};

export const updateUserStatus: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const user = await userService.updateUserStatus(res.locals.user.id, input.userId, input.body.isActive);
  sendSuccess(res, { user });
};
