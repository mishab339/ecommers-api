import type { RequestHandler } from 'express';
import { validateUserQuery, validateUserStatus } from './user.validation';
import { User } from './user.model';

export const listUsers: RequestHandler = async (req, res) => {
  const { page, limit } = validateUserQuery(req.query);
  const [records, total] = await Promise.all([
    User.find().sort({ _id: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(),
  ]);
  const users = records.map(({ id, name, email, role, isActive }) => ({
    id, name, email, role, isActive,
  }));
  res.json({ users, total, page, limit });
};

export const updateUserStatus: RequestHandler = async (req, res) => {
  const { userId, body } = validateUserStatus(req.params.id, req.body);
  if (!body.isActive && userId === res.locals.user.id) {
    res.status(409).json({ error: 'You cannot deactivate your own account' });
    return;
  }
  const user = await User.findByIdAndUpdate(userId, body, { new: true });
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user: { id: user.id, isActive: user.isActive } });
};
