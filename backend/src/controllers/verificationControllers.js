
import Contact from "../models/Contact.js";
import Career from "../models/Career.js";
import Client from "../models/Client.js";

import {
  verifyEmailOtp,
  createAndSendEmailOtp,
} from "../services/emailVerification.js";

import {
  sendPhoneOtp,
  verifyPhoneOtp,
} from "../services/phoneOtpService.js";

// Map each form purpose to its MongoDB model.
const submissionModels = {
  contact: Contact,
  careers: Career,
  client: Client,
};

// Get the correct model.
function getSubmissionModel(purpose) {
  const Model = submissionModels[purpose];

  if (!Model) {
    throw new Error("Invalid submission type.");
  }

  return Model;
}



export async function verifyEmailController(req, res) {
  const session = await mongoose.startSession();

  try {
    const { purpose, recordId, email, otp } = req.validatedBody;

    const SubmissionModel = getSubmissionModel(purpose);

    let verificationResult;

    await session.withTransaction(async () => {

      // 1. Find the submission inside the transaction.
      const submission = await SubmissionModel.findById(recordId)
        .session(session);

      if (!submission) {
        throw Object.assign(
          new Error("Submission not found."),
          { statusCode: 404 }
        );
      }

      // 2. Verify that this email belongs to the submission.
      if (submission.email !== email) {
        throw Object.assign(
          new Error("Email does not match this submission."),
          { statusCode: 403 }
        );
      }

      // 3. Prevent duplicate verification.
      if (submission.emailVerified) {
        throw Object.assign(
          new Error("This email has already been verified."),
          { statusCode: 409 }
        );
      }

      // 4. Verify and consume OTP using the SAME session.
      verificationResult = await verifyEmailOtp({
        email,
        purpose,
        recordId,
        otp,
        session,
      });

      // 5. If OTP is incorrect, don't mark submission verified.
      if (!verificationResult.verified) {
        return;
      }

      // 6. Mark submission as verified.
      submission.emailVerified = true;
      submission.emailVerifiedAt = new Date();

      // 7. Save using the SAME session.
      await submission.save({ session });
    });

    // 8. Transaction completed successfully.
    if (!verificationResult.verified) {
      return res.status(400).json({
        success: false,
        message: verificationResult.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Email successfully verified.",
      emailVerified: true,
    });

  } catch (error) {
    console.error("Email verification error:", error);

    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.message || "Email verification failed.",
    });

  } finally {
    // 9. Always close the session.
    await session.endSession();
  }
}

