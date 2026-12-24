// netlify/functions/sendWhatsappOtp.js
export async function handler(event) {
  try {
    const body = JSON.parse(event.body || "{}");
    const phone = String(body.phone || "").trim(); // Expect 10-digit Indian number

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
        body: JSON.stringify({ error: "MSG91_AUTH_KEY or MSG91_WIDGET_ID env var missing" }),
      };
    }

    // MSG91 Widget expects identifier with country code (no +)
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

    const text = await response.text();
    console.log("MSG91 Send OTP status:", response.status, "body:", text.substring(0, 300));

    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "Invalid response from MSG91" }),
      };
    }

    // Successful send returns type: "success" and message = reqId
    if (data.type !== "success" || !data.message) {
      return {
        statusCode: response.status || 500,
        body: JSON.stringify({
          error: data.message || data.error || "Failed to send OTP",
          details: data,
        }),
      };
    }

    // data.message is the reqId that must be used in verify
    const verificationId = data.message;

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        success: true,
        verificationId: verificationId, // this is actually the MSG91 reqId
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