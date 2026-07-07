import twilio from "twilio";

let client;

const getTwilioClient = () => {
  if (!client) {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;

    if (
      !accountSid ||
      !authToken ||
      accountSid === "your_twilio_account_sid" ||
      authToken === "your_twilio_auth_token"
    ) {
      console.warn("WARNING: Twilio credentials are not configured. SMS notifications will be skipped.");
      return null;
    }
    client = twilio(accountSid, authToken);
  }
  return client;
};

/**
 * Send an SMS to the guest enquiry phone number
 * @param {string} toPhone The recipient's phone number
 * @param {string} guestName The name of the guest
 */
export const sendEnquiryConfirmationSMS = async (toPhone, guestName) => {
  const twilioClient = getTwilioClient();
  if (!twilioClient) {
    console.log(`Skipped sending SMS to ${guestName} (${toPhone}): Twilio not configured.`);
    return;
  }

  const fromNumber = process.env.TWILIO_FROM_NUMBER;

  // Format the target phone number for Twilio (E.164 format)
  let formattedPhone = toPhone.trim().replace(/[\s-()]/g, "");
  if (!formattedPhone.startsWith("+")) {
    if (formattedPhone.length === 10) {
      formattedPhone = `+91${formattedPhone}`;
    } else {
      formattedPhone = `+${formattedPhone}`;
    }
  }

  const messageText = `Hello ${guestName}, thank you for your enquiry. Our executive will contact you soon.`;

  try {
    const message = await twilioClient.messages.create({
      body: messageText,
      from: fromNumber,
      to: formattedPhone,
    });
    console.log(`SMS sent successfully to ${formattedPhone}. SID: ${message.sid}`);
    return message;
  } catch (error) {
    console.error(`Failed to send SMS to ${formattedPhone}: ${error.message}`);
  }
};
