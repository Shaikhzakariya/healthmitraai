const crypto = require("crypto");
const Razorpay = require("razorpay");
const { getFirestore } = require("./utils/firebaseAdmin");
const admin = require("firebase-admin");

function jsonResponse(statusCode, data) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
}

function matchesRecoveryToken(token, storedHash) {
  if (typeof token !== "string" || typeof storedHash !== "string") {
    return false;
  }

  const suppliedHash = crypto
    .createHash("sha256")
    .update(token)
    .digest();

  const expectedHash = Buffer.from(storedHash, "hex");

  return (
    suppliedHash.length === expectedHash.length &&
    crypto.timingSafeEqual(suppliedHash, expectedHash)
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
    const { orderId, recoveryToken } = JSON.parse(event.body || "{}");

    if (
      typeof orderId !== "string" ||
      typeof recoveryToken !== "string"
    ) {
      return jsonResponse(400, {
        success: false,
        error: "Order ID and recovery token are required.",
      });
    }

    const db = getFirestore();
    const paymentRef = db.collection("pendingPayments").doc(orderId);
    const snapshot = await paymentRef.get();

    if (!snapshot.exists) {
      return jsonResponse(404, {
        success: false,
        error: "Payment record not found.",
      });
    }

    const record = snapshot.data();

    if (!matchesRecoveryToken(recoveryToken, record.recoveryTokenHash)) {
      return jsonResponse(403, {
        success: false,
        error: "Invalid recovery credentials.",
      });
    }

    // Don't expose the stored recovery-token hash.
    if (record.status === "captured") {
      return jsonResponse(200, {
        success: true,
        status: "captured",
        orderId,
        paymentId: record.paymentId || null,
        plan: record.plan,
        durationMonths: record.durationMonths,
        amount: record.amount,
        currency: record.currency,
      });
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    const [order, paymentsResponse] = await Promise.all([
      razorpay.orders.fetch(orderId),
      razorpay.orders.fetchPayments(orderId),
    ]);

    const payments = paymentsResponse.items || [];

    const capturedPayment = payments.find(
      (payment) =>
        payment.status === "captured" &&
        payment.order_id === orderId &&
        payment.amount === record.amount &&
        payment.currency === record.currency
    );

    const authorizedPayment = payments.find(
      (payment) => payment.status === "authorized"
    );

    const failedPayment = [...payments].reverse().find(
      (payment) => payment.status === "failed"
    );

    let status = "pending";
    let paymentId = null;

    if (capturedPayment) {
      status = "captured";
      paymentId = capturedPayment.id;
    } else if (authorizedPayment) {
      status = "authorized";
      paymentId = authorizedPayment.id;
    } else if (failedPayment) {
      status = "failed";
      paymentId = failedPayment.id;
    }

    await paymentRef.set(
      {
        status,
        paymentId,
        razorpayOrderStatus: order.status,
        lastReconciledAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return jsonResponse(200, {
      success: true,
      status,
      orderId,
      paymentId,
      plan: record.plan,
      durationMonths: record.durationMonths,
      amount: record.amount,
      currency: record.currency,
    });
  } catch (error) {
    console.error("Payment Status Error:", error);

    return jsonResponse(500, {
      success: false,
      error: "Unable to retrieve payment status.",
    });
  }
};