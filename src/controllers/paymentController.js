import Razorpay from "razorpay";
import GuestEnquiry from "../models/GuestEnquiry.js";
import { sendBookingConfirmation } from "../services/whatsappService.js";

// Initialize Razorpay SDK
const getRazorpayInstance = () => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;

  if (!key_id || !key_secret) {
    throw new Error(
      "Razorpay API credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are missing in environment configuration."
    );
  }

  return new Razorpay({ key_id, key_secret });
};

// @desc    Generate Razorpay payment link for an enquiry
// @route   POST /api/payments/enquiry/:enquiryId/link
// @access  Private (Authenticated)
export const generatePaymentLink = async (req, res) => {
  try {
    const { enquiryId } = req.params;
    const enquiry = await GuestEnquiry.findById(enquiryId);

    if (!enquiry) {
      return res.status(404).json({ message: "Guest enquiry not found" });
    }

    if (!enquiry.amountQuoted || enquiry.amountQuoted <= 0) {
      return res.status(400).json({ message: "Enquiry does not have a valid amount quoted." });
    }

    const razorpay = getRazorpayInstance();

    // Clean phone number for Razorpay (keep only digits and '+')
    const cleanedContact = enquiry.phoneNo.replace(/[^0-9+]/g, "");

    const options = {
      amount: enquiry.amountQuoted * 100, // Razorpay expects amount in paise
      currency: "INR",
      accept_partial: false,
      description: `Booking payment for Jalashay Resort - ${enquiry.name}`,
      customer: {
        name: enquiry.name,
        contact: cleanedContact,
      },
      notify: {
        sms: true,
        email: false,
      },
      reminder_enable: true,
      notes: {
        enquiryId: enquiry._id.toString(),
      },
      callback_url: process.env.PAYMENT_CALLBACK_URL || "http://localhost:5173/payment-success",
      callback_method: "get",
    };

    const paymentLink = await razorpay.paymentLink.create(options);

    // Save payment link ID back to the enquiry
    enquiry.razorpayPaymentLinkId = paymentLink.id;
    enquiry.paymentStatus = "Pending";
    await enquiry.save();

    res.status(200).json({
      success: true,
      paymentLinkId: paymentLink.id,
      shortUrl: paymentLink.short_url,
      amount: paymentLink.amount / 100,
    });
  } catch (error) {
    console.error("Razorpay Payment Link Error:", error);
    res.status(500).json({ message: "Failed to generate payment link", error: error.message });
  }
};

// @desc    Verify signature and handle Razorpay Webhook notifications
// @route   POST /api/payments/webhook
// @access  Public
export const handleWebhook = async (req, res) => {
  const signature = req.headers["x-razorpay-signature"];
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!signature) {
    return res.status(400).json({ message: "Missing Razorpay webhook signature header." });
  }

  // Verify webhook signature (if secret is configured)
  if (secret) {
    const rawBodyString = req.rawBody ? req.rawBody.toString("utf8") : "";
    const isValid = Razorpay.validateWebhookSignature(rawBodyString, signature, secret);
    if (!isValid) {
      console.error("Razorpay webhook signature verification failed.");
      return res.status(400).json({ message: "Invalid webhook signature." });
    }
  } else {
    console.warn("RAZORPAY_WEBHOOK_SECRET is not set. Webhook signature validation skipped in development mode.");
  }

  try {
    const { event, payload } = req.body;

    if (event === "payment_link.paid") {
      const paymentLinkEntity = payload.payment_link.entity;
      const enquiryId = paymentLinkEntity.notes?.enquiryId || payload.payment?.entity?.notes?.enquiryId;

      if (!enquiryId) {
        return res.status(400).json({ message: "Webhook payload is missing the notes.enquiryId field." });
      }

      const enquiry = await GuestEnquiry.findById(enquiryId);
      if (!enquiry) {
        return res.status(404).json({ message: `Enquiry with ID ${enquiryId} not found.` });
      }

      const amountPaid = paymentLinkEntity.amount_paid / 100; // convert paise to INR

      enquiry.status = "Booking Confirmed";
      enquiry.paymentStatus = "Completed";
      enquiry.amountReceived = amountPaid;
      enquiry.remarks = `${enquiry.remarks}\n[System Webhook] Payment completed successfully via Razorpay (Link ID: ${paymentLinkEntity.id}).`.trim();

      await enquiry.save();
      console.log(`[Webhook success] Updated Enquiry ${enquiryId} status to Booking Confirmed.`);
      
      // Send WhatsApp confirmation asynchronously
      sendBookingConfirmation(enquiry);
    }

    res.status(200).json({ status: "ok" });
  } catch (error) {
    console.error("Razorpay Webhook Handling Error:", error);
    res.status(500).json({ message: "Internal server error processing webhook", error: error.message });
  }
};
