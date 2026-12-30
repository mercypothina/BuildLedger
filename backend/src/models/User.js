const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  emailVerified: { type: Boolean, default: false },
  otpHash: { type: String, select: false },
  otpExpiresAt: { type: Date, select: false },
  otpSentAt: { type: Date, select: false },
  otpAttempts: { type: Number, default: 0, select: false }
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
