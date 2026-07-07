import mongoose from "mongoose";

const guestEnquirySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    phoneNo: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      enum: [
        "Stay",
        "Tour Package",
        "Event",
        "Wedding",
        "Corporate Retreat",
        "Group Booking",
        "Restaurant Booking",
        "Other",
      ],
      default: "Stay",
      required: true,
    },

    checkIn: {
      type: Date,
      required: true,
    },

    checkOut: {
      type: Date,
      required: true,
    },

    guests: {
      type: Number,
      default: 1,
      min: 1,
    },

    children: {
      type: Number,
      default: 0,
      min: 0,
    },

    status: {
      type: String,
      enum: [
        "New Enquiry",
        "Attempted Contact",
        "Connected",
        "Not Connected",
        "Quotation Sent",
        "Negotiation",
        "Booking Confirmed",
        "Payment Received",
        "Check-in Completed",
        "Not Interested",
      ],
      default: "New Enquiry",
    },

    remarks: {
      type: String,
      default: "",
    },

    followUpDate: {
      type: Date,
      default: null,
    },

    amountQuoted: {
      type: Number,
      default: 0,
      min: 0,
    },

    amountReceived: {
      type: Number,
      default: 0,
      min: 0,
    },

    razorpayPaymentLinkId: {
      type: String,
      default: null,
    },

    paymentStatus: {
      type: String,
      enum: ["Pending", "Completed", "Failed"],
      default: "Pending",
    },

    updatedBy: {
      type: String, // Executive name
      default: null,
    },
  },
  {
    timestamps: true, // createdAt, updatedAt
  }
);

export default mongoose.model("GuestEnquiry", guestEnquirySchema);