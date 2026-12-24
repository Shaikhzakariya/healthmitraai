// netlify/functions/sendWhatsappOtp.js
export async function handler(event) {
  try {
    const body = JSON.parse(event.body || "{}");
    const phone = String(body.phone || "").trim(); // 10-digit only

    if (!phone || phone.length !== 10 || !/^\d+$/.test(phone)) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Valid 10-digit phone number required" }),
      };
    }

    const authKey = process.env.MSG91_AUTH_KEY;
    const widgetId = process.env.MSG91_WIDGET_ID;

    if (!authKey || !widgetId) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "MSG91_AUTH_KEY or MSG91_WIDGET_ID missing" }),
      };
    }

    // MSG91 expects country code + number (no +)
    const identifier = `91${phone}`;

    const response = await fetch("https://api.msg91.com/api/v5/widget/sendOtp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authkey: authKey,
      },
      body: JSON.stringify({
        widgetId: widgetId,
        identifier: identifier,
      }),
    });

    const data = await response.json();
    console.log("MSG91 Send OTP response:", data);

    // Success response shape from MSG91 Widget:
    // { type: "success", message: "<reqId>" }
    if (data.type === "success" && data.message) {
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          success: true,
          verificationId: data.message, // ← this is the reqId
          message: "OTP sent successfully",
        }),
      };
    }

    return {
      statusCode: response.status || 400,
      body: JSON.stringify({
        error: data.message || data.error || "Failed to send OTP",
        details: data,
      }),
    };
  } catch (err) {
    console.error("Send OTP error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: `Internal error: ${err.message}` }),
    };
  }
}