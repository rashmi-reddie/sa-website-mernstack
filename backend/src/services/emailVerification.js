
import crypto from "crypto";
import EmailVerification from "../models/EmailVerification.js";
import { sendEmailOtp } from "./emailService.js";

const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 60;

function hashOtp(otp) {
  const secret = process.env.OTP_SECRET;

  if (!secret) {
    throw new Error("OTP_SECRET is missing from environment configuration.");
  }

  return crypto
    .createHmac("sha256", secret)
    .update(otp)
    .digest("hex");
}

export async function createAndSendEmailOtp({
  email,
  purpose,
  recordId,
}) {
  const normalizedEmail = email.toLowerCase().trim();

  const existing = await EmailVerification.findOne({
    email: normalizedEmail,
    purpose,
    recordId,
    consumedAt: null,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  if (existing) {
    const elapsed = (Date.now() - existing.createdAt.getTime()) / 1000;

    if (elapsed < RESEND_COOLDOWN_SECONDS) {
      throw new Error("Please wait before requesting another OTP.");
    }
  }

  const otp = crypto.randomInt(100000, 1000000).toString();

  const verification = await EmailVerification.create({
    email: normalizedEmail,
    purpose,
    recordId,
    otpHash: hashOtp(otp),
    expiresAt: new Date(
      Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000
    ),
    attempts: 0,
  });

  try {
    await sendEmailOtp(normalizedEmail, otp);
  } catch (error) {
    await EmailVerification.deleteOne({ _id: verification._id });
    throw new Error("Unable to send verification email. Please try again.");
  }

  return {
    message: "Email verification code sent.",
    expiresIn: OTP_EXPIRY_MINUTES * 60,
  };
}

export async function verifyEmailOtp({
  email,
  purpose,
  recordId,
  otp,
}) {
  const normalizedEmail = email.toLowerCase().trim();

  const verification = await EmailVerification.findOne({
    email: normalizedEmail,
    purpose,
    recordId,
    consumedAt: null,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  if (!verification) {
    throw new Error("OTP expired or not found. Request a new code.");
  }

  if (verification.attempts >= MAX_ATTEMPTS) {
    throw new Error("Maximum verification attempts reached.");
  }

  verification.attempts += 1;

  const submittedHash = hashOtp(String(otp));

  const valid =
    /^[0-9]{6}$/.test(String(otp)) &&
    crypto.timingSafeEqual(
      Buffer.from(verification.otpHash, "hex"),
      Buffer.from(submittedHash, "hex")
    );

  if (!valid) {
    await verification.save();
    throw new Error("Incorrect verification code.");
  }

  verification.consumedAt = new Date();
  await verification.save();

  return {
    verified: true,
    message: "Email successfully verified.",
  };
}
