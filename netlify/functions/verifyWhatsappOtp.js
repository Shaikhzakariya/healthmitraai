// netlify/functions/verifyWhatsappOtp.js
import fetch from "node-fetch";

export async function handler(event) {
  try {
    const { phone, otp } = JSON.parse(event.body || "{}");

    if (!phone || !otp) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Phone and OTP required" }),
      };
    }

    const custId = process.env.MESSAGE_CENTRAL_CUST_ID;
    const passKey = process.env.MESSAGE_CENTRAL_PASS_KEY;

    if (!custId || !passKey) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "ENV not loaded" }),
      };
    }

    const response = await fetch(
      `https://cpaas.messagecentral.com/verification/v3/validateOtp?custId=${custId}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          authToken: passKey,
        },
        body: JSON.stringify({
          countryCode: "91",
          mobileNumber: phone,
          otp,
        }),
      }
    );

    const data = await response.json();

    return {
      statusCode: 200,
      body: JSON.stringify(data), // e.g., {responseCode: 200, verificationStatus: "VERIFICATION_COMPLETED"}
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
}