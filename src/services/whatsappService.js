import { makeWASocket, useMultiFileAuthState, DisconnectReason } from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import pino from "pino";
import fs from "fs";

let sock = null;
let isConnected = false;
let qrCodeValue = null;

export const initWhatsApp = async () => {
  try {
    const authDir = "whatsapp_auth";
    // Ensures directory exists
    if (!fs.existsSync(authDir)) {
      fs.mkdirSync(authDir);
    }

    const { state, saveCreds } = await useMultiFileAuthState(authDir);

    const logger = pino({ level: "silent" });

    sock = makeWASocket({
      auth: state,
      logger,
      printQRInTerminal: false, // We'll handle it manually to store it for API
    });

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        qrCodeValue = qr;
        console.log("\nScan the QR code below to link WhatsApp:\n");
        qrcode.generate(qr, { small: true });
      }

      if (connection === "close") {
        isConnected = false;
        const shouldReconnect =
          lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
        console.log("WhatsApp connection closed due to:", lastDisconnect?.error, ", reconnecting:", shouldReconnect);

        // reconnect if not logged out
        if (shouldReconnect) {
          setTimeout(() => initWhatsApp(), 5000);
        } else {
          console.log("WhatsApp logged out or session expired. Automatically clearing session to generate new QR code...");
          qrCodeValue = null;
          
          const authDir = "whatsapp_auth";
          if (fs.existsSync(authDir)) {
            try {
              fs.rmSync(authDir, { recursive: true, force: true });
            } catch (err) {
              console.error("Error deleting auth directory during logout:", err);
            }
          }
          
          setTimeout(() => initWhatsApp(), 2000);
        }
      } else if (connection === "open") {
        console.log("WhatsApp connected successfully!");
        isConnected = true;
        qrCodeValue = null;
      }
    });

  } catch (error) {
    console.error("Failed to initialize WhatsApp connection:", error);
  }
};

export const getWhatsAppStatus = () => {
  return {
    connected: isConnected,
    hasQrCode: !!qrCodeValue,
    qrCode: qrCodeValue, // In a real app, you might want to return a data URI for the frontend
  };
};

export const resetWhatsApp = async () => {
  console.log("Resetting WhatsApp connection...");
  if (sock) {
    try {
      await sock.logout();
    } catch (error) {
      console.error("Error logging out of WhatsApp:", error);
    }
  }
  
  isConnected = false;
  qrCodeValue = null;

  const authDir = "whatsapp_auth";
  if (fs.existsSync(authDir)) {
    try {
      fs.rmSync(authDir, { recursive: true, force: true });
      console.log("Deleted old whatsapp_auth directory.");
    } catch (err) {
      console.error("Error deleting auth directory:", err);
    }
  }

  // Re-initialize to generate a new QR code
  initWhatsApp();
};

export const sendBookingConfirmation = async (enquiry) => {
  if (!isConnected || !sock) {
    console.warn("WhatsApp is not connected. Cannot send booking confirmation.");
    return;
  }

  try {
    // Format the phone number (assuming Indian numbers if no country code)
    let phone = enquiry.phoneNo.replace(/[^0-9+]/g, "");
    if (!phone.startsWith("+")) {
      if (phone.length === 10) phone = "91" + phone;
    } else {
      phone = phone.replace("+", "");
    }
    
    // The WhatsApp ID suffix
    const jid = `${phone}@s.whatsapp.net`;

    const checkInDate = new Date(enquiry.checkIn).toLocaleDateString();
    const checkOutDate = new Date(enquiry.checkOut).toLocaleDateString();

    const message = `🏨 *Booking Confirmed - Jalashy Resort*

Hello ${enquiry.name}! 🎉

Your booking has been confirmed. Here are your details:

📅 *Check-in:* ${checkInDate}
📅 *Check-out:* ${checkOutDate}
👥 *Guests:* ${enquiry.guests} Adults, ${enquiry.children} Children
🏷️ *Category:* ${enquiry.category}
💰 *Amount Paid:* ₹${enquiry.amountReceived}

Thank you for choosing Jalashy Resort!
We look forward to hosting you. 🌴`;

    await sock.sendMessage(jid, { text: message });
    console.log(`WhatsApp booking confirmation sent to ${enquiry.name} (${phone})`);
  } catch (error) {
    console.error("Error sending WhatsApp booking confirmation:", error);
  }
};

// Rate limiter for WhatsApp messages (prevent spamming the same number)
const messageRateLimitMap = new Map();
const RATE_LIMIT_DURATION = 60 * 1000; // 1 minute

export const sendThankYouMessage = async (enquiry) => {
  if (!isConnected || !sock) {
    console.warn("WhatsApp is not connected. Cannot send thank you message.");
    return;
  }

  try {
    let phone = enquiry.phoneNo.replace(/[^0-9+]/g, "");
    if (!phone.startsWith("+")) {
      if (phone.length === 10) phone = "91" + phone;
    } else {
      phone = phone.replace("+", "");
    }

    const now = Date.now();
    const lastSentTime = messageRateLimitMap.get(phone);

    if (lastSentTime && now - lastSentTime < RATE_LIMIT_DURATION) {
      console.warn(`Rate limit active: Skipped sending WhatsApp thank you message to ${phone}`);
      return;
    }

    messageRateLimitMap.set(phone, now);
    
    const jid = `${phone}@s.whatsapp.net`;
    const message = `Hello ${enquiry.name},\n\nThank you for your enquiry at Jalashy Resort! Our executive will contact you soon.`;

    await sock.sendMessage(jid, { text: message });
    console.log(`WhatsApp thank you message sent to ${enquiry.name} (${phone})`);
  } catch (error) {
    console.error("Error sending WhatsApp thank you message:", error);
  }
};

export const sendAdminEnquiryNotification = async (enquiry) => {
  if (!isConnected || !sock) {
    console.warn("WhatsApp is not connected. Cannot send admin notification.");
    return;
  }

  try {
    const adminPhones = ["919518311426", "918149245634"];
    
    const checkInDate = new Date(enquiry.checkIn).toLocaleDateString();
    const checkOutDate = new Date(enquiry.checkOut).toLocaleDateString();

    const message = `🚨 *New Enquiry Received* 🚨
    
👤 *Name:* ${enquiry.name}
📞 *Phone:* ${enquiry.phoneNo}
🏷️ *Category:* ${enquiry.category}
📅 *Dates:* ${checkInDate} to ${checkOutDate}
👥 *Guests:* ${enquiry.guests} Adults, ${enquiry.children} Children
📝 *Remarks:* ${enquiry.remarks || "None"}`;

    for (const phone of adminPhones) {
      const jid = `${phone}@s.whatsapp.net`;
      await sock.sendMessage(jid, { text: message });
      console.log(`WhatsApp admin notification sent to ${phone}`);
    }
  } catch (error) {
    console.error("Error sending WhatsApp admin notification:", error);
  }
};

