import axios from "axios";

export async function handler(event) {
  try {
    const { verificationId, otp } = JSON.parse(event.body);

    // 1️⃣ Generate token again (required)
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

    // 2️⃣ Verify OTP
    const verifyRes = await axios.post(
      "https://cpaas.messagecentral.com/verification/v3/validateOtp",
      null,
      {
        headers: { authToken },
        params: {
          verificationId,
          code: otp,
        },
      }
    );

    return {
      statusCode: 200,
      body: JSON.stringify(verifyRes.data.data),
    };

  } catch (error) {
    console.error("VERIFY OTP ERROR:", error.response?.data || error.message);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "OTP verification failed" }),
    };
  }
}
