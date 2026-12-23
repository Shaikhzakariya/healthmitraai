
exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };

  const response = (statusCode, data) => ({
    statusCode,
    headers,
    body: JSON.stringify(data),
  });

  if (event.httpMethod !== "POST") {
    return response(405, {
      success: false,
      message: "Method not allowed",
    });
  }

  const authKey = process.env.MSG91_AUTH_KEY;

  if (!authKey) {
    return response(500, {
      success: false,
      message: "Server configuration error",
    });
  }

  try {
    const body = JSON.parse(event.body || "{}");

    const accessToken =
      typeof body.accessToken === "string"
        ? body.accessToken.trim()
        : "";

    const phone =
      typeof body.phone === "string"
        ? body.phone.trim()
        : "";

    if (!accessToken || !/^91[6-9]\d{9}$/.test(phone)) {
      return response(422, {
        success: false,
        message: "Invalid verification details",
      });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    let msg91Response;

    try {
      msg91Response = await fetch(
        "https://api.msg91.com/api/v5/widget/verifyAccessToken",
        {
          method: "POST",
          headers: {
            authkey: authKey,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            "access-token": accessToken,
          }),
          signal: controller.signal,
        }
      );
    } finally {
      clearTimeout(timeout);
    }

    const result = await msg91Response.json();

    const verifiedPhone = String(result?.message || "").trim();

    const verified =
      msg91Response.ok &&
      result?.type === "success" &&
      verifiedPhone === phone;

    if (!verified) {
      return response(401, {
        success: false,
        verified: false,
        message: "OTP verification failed",
      });
    }

    return response(200, {
      success: true,
      verified: true,
      phone: verifiedPhone,
    });

  } catch (error) {
    return response(
      error.name === "AbortError" ? 504 : 500,
      {
        success: false,
        message:
          error.name === "AbortError"
            ? "MSG91 verification timed out"
            : "Server verification failed",
      }
    );
  }
};
