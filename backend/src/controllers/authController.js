const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { sendVerificationCode } = require("../utils/email");
const { asyncHandler } = require("../middleware/errors");

const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");
const publicUser = (user) => ({ id: user._id, name: user.name, email: user.email });

async function issueOtp(user) {
  const otp = String(crypto.randomInt(100000, 1000000));
  user.otpHash = hash(otp);
  user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  user.otpSentAt = new Date();
  user.otpAttempts = 0;
  await user.save();
  try {
    await sendVerificationCode(user.email, otp);
  } catch (error) {
    user.otpHash = undefined;
    user.otpExpiresAt = undefined;
    await user.save();
    throw error;
  }
}

const register = asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
    return res.status(400).json({ message: "Enter a valid name and email. Password must contain at least 8 characters." });
  }

  let user = await User.findOne({ email }).select("+passwordHash +otpHash +otpExpiresAt +otpSentAt +otpAttempts");
  if (user && user.emailVerified) return res.status(409).json({ message: "An account with this email already exists." });

  const passwordHash = await bcrypt.hash(password, 12);
  if (!user) user = new User({ name, email, passwordHash });
  else {
    user.name = name;
    user.passwordHash = passwordHash;
  }

  try {
    await issueOtp(user);
  } catch (error) {
    console.error("OTP email delivery failed:", error.message);
    return res.status(503).json({ message: "Could not send the verification email. Check the SMTP settings and try again." });
  }
  res.status(201).json({ message: "Verification code sent to your email.", email });
});

const verifyEmail = asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const otp = String(req.body.otp || "").trim();
  if (!/^\d{6}$/.test(otp)) return res.status(400).json({ message: "Enter the six-digit verification code." });

  const user = await User.findOne({ email }).select("+otpHash +otpExpiresAt +otpAttempts");
  if (!user || user.emailVerified || !user.otpHash) return res.status(400).json({ message: "This verification request is invalid. Register again or request a new code." });
  if (user.otpAttempts >= 5) return res.status(429).json({ message: "Too many incorrect attempts. Request a new verification code." });

  user.otpAttempts += 1;
  if (!user.otpExpiresAt || user.otpExpiresAt < new Date() || user.otpHash !== hash(otp)) {
    await user.save();
    return res.status(400).json({ message: "The code is incorrect or expired." });
  }

  user.emailVerified = true;
  user.otpHash = undefined;
  user.otpExpiresAt = undefined;
  user.otpSentAt = undefined;
  user.otpAttempts = 0;
  await user.save();
  res.json({ message: "Email verified. You can now log in." });
});

const resendOtp = asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const user = await User.findOne({ email }).select("+otpHash +otpExpiresAt +otpSentAt +otpAttempts");
  if (!user || user.emailVerified) return res.json({ message: "If the account can receive a code, a new code will be sent." });
  if (user.otpSentAt && Date.now() - user.otpSentAt.getTime() < 60 * 1000) {
    return res.status(429).json({ message: "Please wait before requesting another code." });
  }
  try {
    await issueOtp(user);
    res.json({ message: "A new verification code has been sent." });
  } catch (error) {
    console.error("OTP resend failed:", error.message);
    res.status(503).json({ message: "Email delivery failed. Check the SMTP configuration." });
  }
});

const login = asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: "Email or password is incorrect." });
  }
  if (!user.emailVerified) return res.status(403).json({ message: "Please verify your email before logging in." });

  const token = jwt.sign({}, process.env.JWT_SECRET, { subject: String(user._id), expiresIn: "7d" });
  res.json({ token, user: publicUser(user) });
});

module.exports = { register, verifyEmail, resendOtp, login };
