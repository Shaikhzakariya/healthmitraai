// netlify/functions/sendWhatsappOtp.js

export async function handler(event) {
  const headers = {
    "Content-Type": "application/json",
  };

  try {
    if (event.httpMethod !== "POST") {
      return {
        statusCode: 405,
        headers,
        body: JSON.stringify({ error: "Method not allowed" }),
      };
    }

    const body = JSON.parse(event.body || "{}");
    const phone = String(body.phone || "").trim();

    // Validate Indian 10-digit mobile number
    if (!/^[6-9]\d{9}$/.test(phone)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: "Valid 10-digit Indian phone number required",
        }),
      };
    }

    const customerId = process.env.MESSAGE_CENTRAL_CUST_ID;
    const password = process.env.MESSAGE_CENTRAL_PASSWORD;
    const email = process.env.MESSAGE_CENTRAL_EMAIL;

    if (!customerId || !password || !email) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          error: "Message Central environment variables are missing",
        }),
      };
    }

    // STEP 1: Generate authentication token
    const key = Buffer.from(password, "utf8").toString("base64");

    const authParams = new URLSearchParams({
      customerId,
      key,
      scope: "NEW",
      country: "91",
      email,
    });

    const authResponse = await fetch(
      `https://cpaas.messagecentral.com/auth/v1/authentication/token?${authParams}`,
      {
        method: "GET",
        headers: {
          accept: "*/*",
        },
      }
    );

    const authText = await authResponse.text();

    let authData;

    try {
      authData = JSON.parse(authText);
    } catch {
      throw new Error("Invalid authentication response from Message Central");
    }

    // Current documentation returns { status, token }
    const authToken =
      authData.token ||
      authData.data?.authToken ||
      authData.data?.token;

    if (!authResponse.ok || !authToken) {
      console.error("Message Central authentication failed:", {
        status: authResponse.status,
        response: authData,
      });

      return {
        statusCode: 502,
        headers,
        body: JSON.stringify({
          error:
            authData.message ||
            authData.error ||
            "Message Central authentication failed",
        }),
      };
    }

    // STEP 2: Send WhatsApp OTP
    const params = new URLSearchParams({
      countryCode: "91",
      customerId,
      flowType: "SMS",
      mobileNumber: phone,
    });

    const sendResponse = await fetch(
      `https://cpaas.messagecentral.com/verification/v3/send?${params}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          authToken,
        },
        body: JSON.stringify({
          type: "OTP",
        }),
      }
    );

    const sendText = await sendResponse.text();

    let sendData;

    try {
      sendData = JSON.parse(sendText);
    } catch {
      throw new Error("Invalid OTP response from Message Central");
    }

    console.log("WhatsApp OTP API status:", sendResponse.status);
    console.log("WhatsApp OTP response code:", sendData.responseCode);

    // STEP 3: Check API response
    if (
      !sendResponse.ok ||
      Number(sendData.responseCode) !== 200
    ) {
      console.error("WhatsApp OTP sending failed:", sendData);

      return {
        statusCode: 502,
        headers,
        body: JSON.stringify({
          error:
            sendData.message ||
            sendData.error ||
            sendData.data?.errorMessage ||
            "WhatsApp OTP sending failed",
          details: sendData,
        }),
      };
    }

    // STEP 4: Extract verification ID
    const verificationId = sendData.data?.verificationId;

    if (!verificationId) {
      console.error("Missing verificationId:", sendData);

      return {
        statusCode: 502,
        headers,
        body: JSON.stringify({
          error: "No verificationId received from Message Central",
        }),
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        verificationId,
        message: "WhatsApp OTP sent successfully",
        timeout: sendData.data?.timeout || 60,
      }),
    };
  } catch (error) {
    console.error("Send WhatsApp OTP error:", error.message);

    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: error.message || "Internal server error",
      }),
    };
  }
}