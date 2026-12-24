// netlify/functions/verifyWhatsappOtp.js
export async function handler(event) {
  try {
    const body = JSON.parse(event.body || "{}");
    const phone = String(body.phone || "").trim();
    const otp = String(body.otp || "").trim();
    const requestId = body.reqId || body.verificationId;

    console.log("=== VERIFY REQUEST ===", { phone, otpLength: otp?.length, requestId });

    if (!phone || phone.length !== 10 || !otp || !requestId) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Phone (10 digits), OTP and verificationId required" }),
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

    // 1. Call MSG91 verifyOtp
    const verifyRes = await fetch("https://api.msg91.com/api/v5/widget/verifyOtp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authkey: authKey,
      },
      body: JSON.stringify({
        widgetId,
        reqId: requestId,
        otp,
      }),
    });

    const verifyData = await verifyRes.json();
    console.log("MSG91 verifyOtp FULL response →", JSON.stringify(verifyData, null, 2));

    // Success condition
    if (verifyData.type === "success") {
      // Optional: try to extract access-token just for logging / future use
      const accessToken =
        verifyData["access-token"] ||
        verifyData.access_token ||
        (typeof verifyData.message === "string" && verifyData.message.includes(".") 
          ? verifyData.message 
          : null);

      console.log("OTP verified successfully. access-token present?", !!accessToken);

      // We treat successful verifyOtp as enough for registration
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          success: true,
          verified: true,
          responseCode: 200,
          data: {
            verificationStatus: "VERIFICATION_COMPLETED",
          },
          phone: `91${phone}`,
          message: "OTP verified successfully",
        }),
      };
    }

    // Failed
    return {
      statusCode: 401,
      body: JSON.stringify({
        error: verifyData.message || "Invalid or expired OTP",
        details: verifyData,
      }),
    };
  } catch (err) {
    console.error("Verify handler error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
}