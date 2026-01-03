// netlify/functions/verifyWhatsappOtp.js
export async function handler(event) {
  try {
    const { phone, otp, verificationId } = JSON.parse(event.body || "{}");

    if (!phone || !otp || !verificationId) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Phone, OTP, and verificationId required" }),
      };
    }

    const authToken = process.env.MESSAGE_CENTRAL_PASS_KEY;

    if (!authToken) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "ENV not loaded" }),
      };
    }

    console.log("Verify using verificationId:", verificationId.substring(0, 8) + "...");
    console.log("OTP entered:", otp);
    console.log("Phone:", phone);

    // Minimal required params for WhatsApp validation
    const url = `https://cpaas.messagecentral.com/verification/v3/validateOtp?` +
      `verificationId=${encodeURIComponent(verificationId)}` +
      `&code=${otp}` +
      `&flowType=WHATSAPP`;  // Critical for WhatsApp flow

    const response = await fetch(url, {
      method: "GET",
      headers: {
        authToken: authToken,
      },
    });

    console.log("Verify API status:", response.status);

    const text = await response.text();  // Raw text first for debugging
    console.log("Raw response body:", text.substring(0, 500) + (text.length > 500 ? "..." : ""));

    if (!response.ok) {
      return {
        statusCode: response.status,
        body: JSON.stringify({
          error: "API request failed",
          status: response.status,
          rawBody: text,
        }),
      };
    }

    let data;
    try {
      data = JSON.parse(text);
    } catch (parseErr) {
      console.error("Failed to parse JSON:", parseErr);
      return {
        statusCode: 500,
        body: JSON.stringify({
          error: "Invalid JSON from API",
          rawBody: text,
        }),
      };
    }

    console.log("Parsed data:", data);

    return {
      statusCode: 200,
      body: JSON.stringify(data),
    };
  } catch (err) {
    console.error("Verify error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
}