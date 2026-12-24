// netlify/functions/verifyWhatsappOtp.js
export async function handler(event) {
  try {
    const body = JSON.parse(event.body || "{}");
    const phone = String(body.phone || "").trim();
    const otp = String(body.otp || "").trim();
    const requestId = body.reqId || body.verificationId; // support both keys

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

    // 1. Verify OTP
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

    // Extract access token (MSG91 returns it in different places sometimes)
    const accessToken =
      verifyData["access-token"] ||
      verifyData.access_token ||
      (typeof verifyData.message === "string" && verifyData.message.includes(".") ? verifyData.message : null) ||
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

    // 2. Verify the access token (recommended)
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

    // tokenData.message is usually the full number like "917718826537"
    const verifiedPhone = String(tokenData.message || tokenData.data || "").replace(/\D/g, "");
    const expectedPhone = `91${phone}`;

    const phoneMatches =
      tokenData.type === "success" &&
      (verifiedPhone === expectedPhone ||
        verifiedPhone.endsWith(phone) ||
        verifiedPhone === phone);

    if (phoneMatches) {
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

    // Token verification failed even though OTP was accepted
    return {
      statusCode: 401,
      body: JSON.stringify({
        error: "OTP verification failed (token / phone mismatch)",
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