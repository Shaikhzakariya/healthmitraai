const crypto = require("crypto");
const Razorpay = require("razorpay");
const { getFirestore } = require("./utils/firebaseAdmin");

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
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  };
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, {
      success: false,
      error: "Method Not Allowed",
    });
  }

  try {
    if (!process.env.RAZORPAY_KEY_ID ||
        !process.env.RAZORPAY_KEY_SECRET) {
      throw new Error("Razorpay environment variables are missing.");
    }

    const { plan, durationMonths } = JSON.parse(event.body || "{}");

    if (
      !Object.prototype.hasOwnProperty.call(plans, plan) ||
      !Object.prototype.hasOwnProperty.call(discounts, durationMonths)
    ) {
      return jsonResponse(400, {
        success: false,
        error: "Invalid plan or duration.",
      });
    }

    // Always calculate the amount on the server.
    const amountInRupees = Math.round(
      plans[plan] *
      durationMonths *
      (1 - discounts[durationMonths])
    );

    const amountInPaise = amountInRupees * 100;

    if (!Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) {
      throw new Error("Invalid calculated payment amount.");
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    const order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: `receipt_${Date.now()}_${plan}`,
      notes: {
        plan,
        durationMonths: String(durationMonths),
        description: `${plan} Plan - ${durationMonths} Month(s)`,
      },
    });

    // A random token allows the app to recover this order later.
    const recoveryToken = crypto.randomBytes(32).toString("hex");
    const recoveryTokenHash = crypto
      .createHash("sha256")
      .update(recoveryToken)
      .digest("hex");

    const db = getFirestore();

    await db.collection("pendingPayments").doc(order.id).set({
      orderId: order.id,
      plan,
      durationMonths,
      amount: order.amount,
      currency: order.currency,
      status: "pending",
      paymentId: null,
      recoveryTokenHash,
      createdAt: require("firebase-admin").firestore.FieldValue.serverTimestamp(),
      updatedAt: require("firebase-admin").firestore.FieldValue.serverTimestamp(),
    });

    return jsonResponse(200, {
      success: true,
      key: process.env.RAZORPAY_KEY_ID,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      plan,
      durationMonths,
      recoveryToken,
    });
  } catch (error) {
    console.error("Razorpay Order Creation Error:", error);

    return jsonResponse(500, {
      success: false,
      error: "Unable to create payment order.",
    });
  }
};