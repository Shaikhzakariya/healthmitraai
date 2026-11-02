const crypto = require("crypto");
const { getFirestore } = require("./utils/firebaseAdmin");
const admin = require("firebase-admin");

function jsonResponse(statusCode, data) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
}

function verifyWebhookSignature(rawBody, signature, secret) {
  if (!signature || !secret) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest();

  let received;

  try {
    received = Buffer.from(signature, "hex");
  } catch {
    return false;
  }

  return (
    received.length === expected.length &&
    crypto.timingSafeEqual(received, expected)
  );
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, {
      success: false,
      error: "Method Not Allowed",
    });
  }

  try {
    const signature =
      event.headers?.["x-razorpay-signature"] ||
      event.headers?.["X-Razorpay-Signature"];

    if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
      throw new Error("Razorpay webhook secret is not configured.");
    }

    // Verify the original request bytes, not re-serialized JSON.
    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64")
      : Buffer.from(event.body || "", "utf8");

    if (
      !verifyWebhookSignature(
        rawBody,
        signature,
        process.env.RAZORPAY_WEBHOOK_SECRET
      )
    ) {
      return jsonResponse(400, {
        success: false,
        error: "Invalid webhook signature.",
      });
    }

    const payload = JSON.parse(rawBody.toString("utf8"));
    const eventType = payload.event;

    const payment =
      payload.payload?.payment?.entity || null;

    const order =
      payload.payload?.order?.entity || null;

    const orderId =
      payment?.order_id || order?.id;

    if (!orderId) {
      // Valid event, but not one associated with an order we can process.
      return jsonResponse(200, { received: true });
    }

    const db = getFirestore();
    const paymentRef = db.collection("pendingPayments").doc(orderId);

    const snapshot = await paymentRef.get();

    // Ignore events for orders not created by this application.
    if (!snapshot.exists) {
      return jsonResponse(200, { received: true });
    }

    const existing = snapshot.data();

    if (eventType === "payment.captured" || eventType === "order.paid") {
      if (
        payment &&
        payment.status !== "captured"
      ) {
        return jsonResponse(200, { received: true });
      }

      const capturedAmount = payment?.amount ?? order?.amount;
      const capturedCurrency = payment?.currency ?? order?.currency;

      if (
        capturedAmount !== existing.amount ||
        capturedCurrency !== existing.currency
      ) {
        console.error("Webhook payment amount/currency mismatch.", orderId);
        return jsonResponse(400, {
          success: false,
          error: "Payment details do not match the pending order.",
        });
      }

      await paymentRef.set(
        {
          status: "captured",
          paymentId: payment?.id || existing.paymentId || null,
          capturedAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          lastWebhookEvent: eventType,
        },
        { merge: true }
      );
    } else if (eventType === "payment.failed") {
      // A failed attempt does not necessarily mean the whole order is over.
      // Another payment attempt may still succeed.
      await paymentRef.set(
        {
          lastFailedPaymentId: payment?.id || null,
          lastFailureAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          lastWebhookEvent: eventType,
        },
        { merge: true }
      );
    }

    return jsonResponse(200, { received: true });
  } catch (error) {
    console.error("Razorpay Webhook Error:", error);

    return jsonResponse(500, {
      success: false,
      error: "Webhook processing failed.",
    });
  }
};