// netlify/functions/sendWhatsappOtp.js
export async function handler(event) {
  try {
    const body = JSON.parse(event.body || "{}");
    const phone = body.phone;

    if (!phone || phone.length !== 10 || !/^\d+$/.test(phone)) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Valid 10-digit phone number required" }),
      };
    }

    const authKey = process.env.MSG91_AUTH_KEY?.trim();
    const widgetId = process.env.MSG91_WIDGET_ID?.trim();

    if (!authKey || !widgetId) {
      return {
        statusCode: 500,
        body: JSON.stringify({
          error: "Missing MSG91_AUTH_KEY or MSG91_WIDGET_ID",
        }),
      };
    }

    console.log("Using Widget ID:", widgetId.substring(0, 8) + "...");
    console.log("Auth Key length:", authKey.length);

    const identifier = `91${phone}`;

    // Method 1: authkey header
    let response = await fetch("https://api.msg91.com/api/v5/widget/sendOtp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authkey: authKey,
      },
      body: JSON.stringify({
        widgetId,
        identifier,
      }),
    });

    let data = await response.json();
    console.log("Method 1 (authkey header):", data);

    // Method 2: tokenAuth in body (if Method 1 failed)
    if (data.type === "error") {
      response = await fetch("https://api.msg91.com/api/v5/widget/sendOtp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          widgetId,
          identifier,
          tokenAuth: authKey,
        }),
      });

      data = await response.json();
      console.log("Method 2 (tokenAuth body):", data);
    }

    if (data.type === "success" && data.message) {
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          success: true,
          reqId: data.message,
          verificationId: data.message,
          message: "OTP sent successfully",
        }),
      };
    }

    return {
      statusCode: 400,
      body: JSON.stringify({
        error: data.message || "Failed to send OTP",
        details: data,
      }),
    };
  } catch (err) {
    console.error("Handler error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
}