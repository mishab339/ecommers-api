import { getLogger } from "@/config/logger";
import bcrypt from "bcrypt";
import { ApiError } from "@/middleware/errors";
import { User } from "@/modules/users/user.model";

export async function listUsers({
  page,
  limit,
}: {
  page: number;
  limit: number;
}) {
  const [records, total] = await Promise.all([
    User.find()
      .sort({ _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(),
  ]);
  const users = records.map(({ id, name, email, role, isActive }) => ({
    id,
    name,
    email,
    role,
    isActive,
  }));
  return { users, total, page, limit };
}

export async function updateUserStatus(
  adminId: string,
  userId: string,
  isActive: boolean,
) {
  if (!isActive && userId === adminId) {
    throw new ApiError(409, "You cannot deactivate your own account");
  }
  const user = await User.findByIdAndUpdate(
    userId,
    { isActive },
    { new: true },
  );
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  getLogger().info(
    { event: "user.status", adminId, userId, isActive },
    "Account status changed",
  );
  return { id: user.id, isActive: user.isActive };
}

export async function createAdmin(email: string) {
  // const password = randomBytes(24).toString('base64url');
  const password = "Admin@123";
  const admin = await User.create({
    name: "Administrator",
    email,
    role: "admin",
    passwordHash: await bcrypt.hash(password, 12),
  });
  getLogger().info(
    { event: "admin.created", userId: admin.id },
    "Administrator created",
  );
  return password;
}
