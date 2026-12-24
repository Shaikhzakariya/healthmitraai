// netlify/functions/verifyWhatsappOtp.js
export async function handler(event) {
  try {
    const { phone, otp, verificationId, reqId } = JSON.parse(event.body || "{}");
    const requestId = reqId || verificationId; // support both keys

    if (!phone || !otp || !requestId) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Phone, OTP, and reqId/verificationId required" }),
      };
    }

    const authKey = process.env.MSG91_AUTH_KEY;
    const widgetId = process.env.MSG91_WIDGET_ID;

    if (!authKey || !widgetId) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "MSG91 env vars missing" }),
      };
    }

    // 1. Verify OTP with MSG91 Widget
    const verifyRes = await fetch("https://api.msg91.com/api/v5/widget/verifyOtp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authkey: authKey,
      },
      body: JSON.stringify({
        widgetId: widgetId,
        reqId: requestId,
        otp: otp,
      }),
    });

    const verifyData = await verifyRes.json();
    console.log("MSG91 Verify OTP response:", verifyData);

    // On success MSG91 returns an access-token (JWT) in message or access-token field
    const accessToken =
      verifyData["access-token"] ||
      verifyData.message ||
      verifyData.data?.["access-token"];

    if (verifyData.type !== "success" || !accessToken) {
      return {
        statusCode: 401,
        body: JSON.stringify({
          error: verifyData.message || "Invalid or expired OTP",
          details: verifyData,
        }),
      };
    }

    // 2. Double-check the access token (recommended)
    const tokenRes = await fetch("https://api.msg91.com/api/v5/widget/verifyAccessToken", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authkey: authKey,
      },
      body: JSON.stringify({
        "access-token": accessToken,
      }),
    });

    const tokenData = await tokenRes.json();
    console.log("MSG91 Verify Access Token response:", tokenData);

    // tokenData.message should be the verified mobile number (e.g. 917718826537)
    const verifiedPhone = String(tokenData.message || tokenData.data || "").replace(/\D/g, "");
    const expectedPhone = `91${phone}`;

    if (
      tokenData.type === "success" &&
      (verifiedPhone === expectedPhone || verifiedPhone.endsWith(phone))
    ) {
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
          phone: expectedPhone,
          message: "OTP verified successfully",
        }),
      };
    }

    return {
      statusCode: 401,
      body: JSON.stringify({
        error: "OTP verification failed (token mismatch)",
        details: tokenData,
      }),
    };
  } catch (err) {
    console.error("Verify error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
}