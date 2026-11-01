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
    const { plan, durationMonths } = JSON.parse(event.body || '{}');

    if (
      !Object.prototype.hasOwnProperty.call(plans, plan) ||
      !Object.prototype.hasOwnProperty.call(discounts, durationMonths)
    ) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          success: false,
          error: 'Invalid plan or duration.',
        }),
      };
    }

    // Calculate the price on the server, never trust the app's amount.
    const monthlyPrice = plans[plan];
    const discount = discounts[durationMonths];

    const amountInRupees = Math.round(
      monthlyPrice * durationMonths * (1 - discount)
    );

    if (amountInRupees <= 0) {
      throw new Error('Invalid calculated payment amount.');
    }

    const order = await razorpay.orders.create({
      amount: amountInRupees * 100,
      currency: 'INR',
      receipt: `receipt_${Date.now()}_${plan}`,
      notes: {
        plan,
        durationMonths: String(durationMonths),
        description: `${plan} Plan - ${durationMonths} Month(s)`,
      },
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        key: process.env.RAZORPAY_KEY_ID,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        plan,
        durationMonths,
      }),
    };
  } catch (error) {
    console.error('Razorpay Order Creation Error:', error);

    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        success: false,
        error: 'Unable to create payment order.',
      }),
    };
  }
};