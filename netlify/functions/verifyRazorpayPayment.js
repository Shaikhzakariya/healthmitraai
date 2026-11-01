const crypto = require('crypto');
const Razorpay = require('razorpay');

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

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

exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json' };

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ success: false, error: 'Method Not Allowed' }),
    };
  }

  try {
    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
    } = JSON.parse(event.body || '{}');

    if (
      typeof razorpay_payment_id !== 'string' ||
      typeof razorpay_order_id !== 'string' ||
      typeof razorpay_signature !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(razorpay_signature)
    ) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ success: false, error: 'Invalid payment details.' }),
      };
    }

    // Verify the Razorpay signature using the server secret.
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const received = Buffer.from(razorpay_signature, 'hex');
    const expected = Buffer.from(expectedSignature, 'hex');

    if (
      received.length !== expected.length ||
      !crypto.timingSafeEqual(received, expected)
    ) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ success: false, error: 'Invalid payment signature.' }),
      };
    }

    // Retrieve the actual order and payment from Razorpay.
    const [order, payment] = await Promise.all([
      razorpay.orders.fetch(razorpay_order_id),
      razorpay.payments.fetch(razorpay_payment_id),
    ]);

    const plan = order.notes?.plan;
    const durationMonths = Number(order.notes?.durationMonths);

    if (
      !Object.prototype.hasOwnProperty.call(plans, plan) ||
      !Object.prototype.hasOwnProperty.call(discounts, durationMonths)
    ) {
      throw new Error('Invalid order plan or duration.');
    }

    const expectedAmount = Math.round(
      plans[plan] * durationMonths * (1 - discounts[durationMonths])
    ) * 100;

    const valid =
      payment.order_id === order.id &&
      payment.status === 'captured' &&
      order.amount === expectedAmount &&
      payment.amount === expectedAmount &&
      order.currency === 'INR' &&
      payment.currency === 'INR';

    return {
      statusCode: valid ? 200 : 400,
      headers,
      body: JSON.stringify({
        success: valid,
        error: valid ? undefined : 'Payment verification failed.',
      }),
    };
  } catch (error) {
    console.error('Razorpay Verification Error:', error);

    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        success: false,
        error: 'Unable to verify payment.',
      }),
    };
  }
};