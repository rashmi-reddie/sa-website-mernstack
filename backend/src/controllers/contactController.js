import Contact from "../models/Contact.js";
import { createAndSendEmailOtp } from "../services/emailVerification.js";
import { sendPhoneOtp } from "../services/phoneOtpService.js";

export async function createContact(req, res, next) {
  let contact;

  try {
    const { firstName, email, phone, message } = req.validatedBody;

    // Save contact enquiry as pending verification
    contact = await Contact.create({
      firstName,
      email,
      phone,
      message,
      emailVerified: false,
      phoneVerified: false,
      status: "pending_verification",
    });

    // Send email OTP
    await createAndSendEmailOtp({
      email,
      purpose: "contact",
      recordId: contact._id,
    });

    // Send phone OTP
    await sendPhoneOtp(phone);

    return res.status(201).json({
      success: true,
      message: "Contact enquiry received. Please verify your email and phone.",
      data: {
  recordId: contact._id,
  purpose: "contact",
  verificationRequired: {
    email: true,
    phone: true,
  },
  otpDelivery: {
    email: emailSent,
    phone: phoneSent,
  },
},
    });
  } catch (error) {
    // Remove the incomplete contact record if sending fails
    if (contact) {
      await Contact.deleteOne({ _id: contact._id }).catch(() => {});
    }

    next(error);
  }
}
