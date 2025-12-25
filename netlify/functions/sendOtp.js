import axios from "axios";

export async function handler(event) {
  try {
    const { mobileNumber } = JSON.parse(event.body);

    // 1️⃣ Generate token directly
    const tokenRes = await axios.post(
      "https://cpaas.messagecentral.com/auth/v1/authentication/token",
      null,
      {
        params: {
          customerId: process.env.MC_CUSTOMER_ID,
          key: process.env.MC_API_KEY,
          scope: "NEW",
        },
      }
    );

    const authToken = tokenRes.data.data.authToken;

    // 2️⃣ Send OTP via WhatsApp/SMS
    const otpRes = await axios.post(
      "https://cpaas.messagecentral.com/verification/v3/send",
      null,
      {
        headers: { authToken },
        params: {
          countryCode: "91",
          flowType: "WHATSAPP", // or SMS
          mobileNumber,
          otpLength: 6,
        },
      }
    );

    return {
      statusCode: 200,
      body: JSON.stringify({
        verificationId: otpRes.data.data.verificationId,
      }),
    };

  } catch (error) {
    console.error("SEND OTP ERROR:", error.response?.data || error.message);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "OTP send failed" }),
    };
  }
}
