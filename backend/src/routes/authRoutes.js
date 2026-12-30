const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const controller = require("../controllers/authController");

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
router.post("/register", authLimiter, controller.register);
router.post("/verify-email", authLimiter, controller.verifyEmail);
router.post("/resend-otp", authLimiter, controller.resendOtp);
router.post("/login", authLimiter, controller.login);
module.exports = router;
