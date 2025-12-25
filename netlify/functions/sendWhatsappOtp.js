// netlify/functions/sendWhatsappOtp.js
export async function handler(event) {
  try {
    const body = JSON.parse(event.body || "{}");
    const phone = body.phone; // Expect 10-digit string, e.g., "7788266537"

    if (!phone || phone.length !== 10 || !/^\d+$/.test(phone)) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Valid 10-digit phone number required" }),
      };
    }

    const customerId = process.env.MESSAGE_CENTRAL_CUST_ID;
    const passKey = process.env.MESSAGE_CENTRAL_PASS_KEY; // Base64-encoded password

    // Enhanced env check
    if (!customerId) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "MESSAGE_CENTRAL_CUST_ID env var missing or empty" }),
      };
    }
    if (!passKey) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "MESSAGE_CENTRAL_PASS_KEY env var missing or empty" }),
      };
    }

    console.log("Using CUST_ID:", customerId.substring(0, 5) + "..."); // Partial log

    // Step 1: Generate fresh auth token (GET request, per cURL example)
    const tokenUrl = `https://cpaas.messagecentral.com/auth/v1/authentication/token?customerId=${customerId}&key=${encodeURIComponent(passKey)}&scope=NEW&country=91&email=test@messagecentral.com`;
    const tokenResponse = await fetch(tokenUrl, {
      method: "GET",  // FIXED: Use GET, not POST
      headers: { 'accept': '*/*' },
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      console.error("Token gen error details:", errorText);
      return {
        statusCode: tokenResponse.status,
        body: JSON.stringify({ error: `Token generation failed (${tokenResponse.status}): ${errorText}` }),
      };
    }

    const tokenData = await tokenResponse.json();
    if (!tokenData.token) {
      console.error("Token response:", JSON.stringify(tokenData));
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "No token in response. Check account setup." }),
      };
    }
    const authToken = tokenData.token;
    console.log("Token generated successfully (length:", authToken.length, ")");

    // Step 2: Send OTP via WhatsApp (POST)
    const url = `https://cpaas.messagecentral.com/verification/v3/send?countryCode=91&customerId=${customerId}&flowType=WHATSAPP&mobileNumber=${phone}`;

    const otpResponse = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "authToken": authToken,
      },
      body: JSON.stringify({ type: "OTP" }),  // Per guide: Explicitly set type=OTP
    });

    const otpText = await otpResponse.text();
    console.log("OTP send status:", otpResponse.status, "response preview:", otpText.substring(0, 200) + "...");

    if (!otpResponse.ok) {
      return {
        statusCode: otpResponse.status,
        body: otpText, // Raw for debugging (e.g., {"errorCode": "INVALID_TOKEN"})
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: otpText, // e.g., {"responseCode":200,"data":{"verificationId":"xxx"}}
    };
  } catch (err) {
    console.error("Handler error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: `Internal error: ${err.message}` }),
    };
  }
}