// netlify/functions/sendWhatsappOtp.js
export async function handler(event) {
  try {
    const body = JSON.parse(event.body || "{}");
    const phone = body.phone; // Expect 10-digit string, e.g., "7718826537"

    if (!phone || phone.length !== 10 || !/^\d+$/.test(phone)) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Valid 10-digit phone number required" }),
      };
    }

    const customerId = process.env.MESSAGE_CENTRAL_CUST_ID;
    const authToken = process.env.MESSAGE_CENTRAL_PASS_KEY; // Direct JWT token

    if (!customerId) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "MESSAGE_CENTRAL_CUST_ID env var missing" }),
      };
    }
    if (!authToken) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "MESSAGE_CENTRAL_PASS_KEY (JWT) env var missing" }),
      };
    }

    console.log("Using CUST_ID:", customerId.substring(0, 8) + "...");
    console.log("Using authToken length:", authToken.length);

    const url = `https://cpaas.messagecentral.com/verification/v3/send?countryCode=91&customerId=${encodeURIComponent(customerId)}&flowType=WHATSAPP&mobileNumber=${phone}`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "authToken": authToken,
      },
      body: JSON.stringify({ type: "OTP" }),
    });

    const text = await response.text();
    console.log("Send status:", response.status, "body preview:", text.substring(0, 200) + (text.length > 200 ? "..." : ""));

    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "Invalid response from Message Central" }),
      };
    }

    if (!response.ok || data.responseCode !== 200) {
      return {
        statusCode: response.status || 500,
        body: JSON.stringify({
          error: data.message || data.error || "Failed to send OTP",
          details: data,
        }),
      };
    }

    // Extract verificationId – this is REQUIRED for verification step
    const verificationId = data.data?.verificationId;

    if (!verificationId) {
      console.error("No verificationId in successful response:", data);
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "OTP sent but no verificationId received" }),
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        success: true,
        verificationId: verificationId,
        message: "OTP sent successfully",
      }),
    };
  } catch (err) {
    console.error("Handler error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: `Internal error: ${err.message}` }),
    };
  }
}