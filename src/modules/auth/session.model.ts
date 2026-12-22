import { model, Schema } from "mongoose";

const sessionSchema = new Schema({
  userId: { type: String, required: true, index: true },
  accessTokenId: { type: String, required: true },
  refreshTokenHash: {
    type: String,
    required: true,
    unique: true,
    select: false,
  },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export const Session = model("Session", sessionSchema);
