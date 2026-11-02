const crypto = require("crypto");
const Razorpay = require("razorpay");
const { getFirestore } = require("./utils/firebaseAdmin");
const admin = require("firebase-admin");

const plans = {
  Premium: 1,
  Royal: 2,
};

const discounts = {
  1: 0,
  3: 0.10,
  6: 0.15,
  12: 0.20,
};

function jsonResponse(statusCode, data) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
}

function safeSignatureMatch(expectedHex, receivedHex) {
  if (!/^[a-f0-9]{64}$/i.test(receivedHex || "")) {
    return false;
  }

  const expected = Buffer.from(expectedHex, "hex");
  const received = Buffer.from(receivedHex, "hex");

  return (
    expected.length === received.length &&
    crypto.timingSafeEqual(expected, received)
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
    const {
      razorpay_payment_id: paymentId,
      razorpay_order_id: orderId,
      razorpay_signature: signature,
    } = JSON.parse(event.body || "{}");

    if (
      typeof paymentId !== "string" ||
      typeof orderId !== "string" ||
      typeof signature !== "string"
    ) {
      return jsonResponse(400, {
        success: false,
        error: "Invalid payment details.",
      });
    }

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    if (!safeSignatureMatch(expectedSignature, signature)) {
      return jsonResponse(400, {
        success: false,
        error: "Invalid payment signature.",
      });
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    const [order, payment] = await Promise.all([
      razorpay.orders.fetch(orderId),
      razorpay.payments.fetch(paymentId),
    ]);

    const plan = order.notes?.plan;
    const durationMonths = Number(order.notes?.durationMonths);

    if (
      !Object.prototype.hasOwnProperty.call(plans, plan) ||
      !Object.prototype.hasOwnProperty.call(discounts, durationMonths)
    ) {
      throw new Error("Invalid order plan or duration.");
    }

    const expectedAmount =
      Math.round(
        plans[plan] *
        durationMonths *
        (1 - discounts[durationMonths])
      ) * 100;

    const valid =
      payment.order_id === order.id &&
      payment.status === "captured" &&
      order.amount === expectedAmount &&
      payment.amount === expectedAmount &&
      order.currency === "INR" &&
      payment.currency === "INR";

    if (!valid) {
      return jsonResponse(400, {
        success: false,
        verified: false,
        error: "Payment is not captured or payment verification failed.",
        paymentStatus: payment.status,
      });
    }

    const db = getFirestore();
    const paymentRef = db.collection("pendingPayments").doc(orderId);

    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(paymentRef);

      if (!snapshot.exists) {
        throw new Error("Pending payment record not found.");
      }

      const existing = snapshot.data();

      if (
        existing.plan !== plan ||
        existing.durationMonths !== durationMonths ||
        existing.amount !== expectedAmount ||
        existing.currency !== "INR"
      ) {
        throw new Error("Pending payment details do not match the order.");
      }

      // Idempotent: repeated callbacks do not create repeated activations.
      transaction.set(
        paymentRef,
        {
          status: "captured",
          paymentId,
          capturedAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    });

    return jsonResponse(200, {
      success: true,
      verified: true,
      paymentStatus: "captured",
      paymentId,
      orderId,
      plan,
      durationMonths,
    });
  } catch (error) {
    console.error("Razorpay Verification Error:", error);

    return jsonResponse(500, {
      success: false,
      error: "Unable to verify payment.",
    });
  }
};