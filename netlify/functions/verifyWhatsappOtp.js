// netlify/functions/verifyWhatsappOtp.js
export async function handler(event) {
  try {
    const body = JSON.parse(event.body || "{}");
    const phone = String(body.phone || "").trim();           // 10-digit
    const otp = String(body.otp || "").trim();
    const requestId = body.reqId || body.verificationId;

    console.log("Incoming verify request →", { phone, otp, requestId });

    if (!phone || phone.length !== 10 || !otp || !requestId) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Phone (10 digits), OTP and verificationId are required" }),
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

    // ---------- 1. Call MSG91 verifyOtp ----------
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
    console.log("MSG91 verifyOtp response →", JSON.stringify(verifyData, null, 2));

    // Extract access-token (MSG91 returns it in different places)
    let accessToken =
      verifyData["access-token"] ||
      verifyData.access_token ||
      verifyData.data?.["access-token"] ||
      verifyData.data?.access_token;

    // Very common: when type === "success", the JWT is in the "message" field
    if (!accessToken && verifyData.type === "success" && typeof verifyData.message === "string") {
      // JWT always contains two dots
      if (verifyData.message.split(".").length === 3) {
        accessToken = verifyData.message;
      }
    }

    if (verifyData.type !== "success" || !accessToken) {
      return {
        statusCode: 401,
        body: JSON.stringify({
          error: verifyData.message || "Invalid or expired OTP",
          details: verifyData,
        }),
      };
    }

    console.log("Extracted access-token (first 30 chars):", accessToken.substring(0, 30) + "...");

    // ---------- 2. Verify the access token ----------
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
    console.log("MSG91 verifyAccessToken response →", JSON.stringify(tokenData, null, 2));

    // tokenData.message usually contains the full number like "917718826537"
    const verifiedRaw = String(tokenData.message || tokenData.data || tokenData.mobile || "").trim();
    const verifiedDigits = verifiedRaw.replace(/\D/g, "");

    const expectedFull = `91${phone}`;
    const phoneMatches =
      tokenData.type === "success" &&
      (verifiedDigits === expectedFull ||
        verifiedDigits === phone ||
        verifiedDigits.endsWith(phone) ||
        verifiedRaw.includes(phone));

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
          phone: expectedFull,
          message: "OTP verified successfully",
        }),
      };
    }

    // Phone mismatch or token verification failed
    return {
      statusCode: 401,
      body: JSON.stringify({
        error: "Verification unauthorized. Please request a new OTP",
        details: {
          tokenData,
          expected: expectedFull,
          received: verifiedDigits || verifiedRaw,
        },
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