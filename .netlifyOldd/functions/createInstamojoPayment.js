// .netlify/functions/createInstamojoPayment.js
// This function creates a payment request on Instamojo and returns the long_url for redirect.

const fetch = require('node-fetch'); // Netlify supports this.

exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { name, email, phone, amount, purpose, plan } = body;

    if (!name || !email || !phone || !amount || !purpose) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Missing required fields' }) };
    }

    const INSTAMOJO_API_KEY = process.env.INSTAMOJO_API_KEY;
    const INSTAMOJO_AUTH_TOKEN = process.env.INSTAMOJO_AUTH_TOKEN;
    const INSTAMOJO_URL = process.env.INSTAMOJO_MODE === 'test' 
      ? 'https://test.instamojo.com/api/1.1/payment-requests/' 
      : 'https://www.instamojo.com/api/1.1/payment-requests/';

    const response = await fetch(INSTAMOJO_URL, {
      method: 'POST',
      headers: {
        'X-Api-Key': INSTAMOJO_API_KEY,
        'X-Auth-Token': INSTAMOJO_AUTH_TOKEN,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        purpose,
        amount: amount.toString(),
        buyer_name: name,
        email,
        phone,
        redirect_url: 'http://localhost:8888/payment-success', // Replace with your actual success URL
        send_email: 'true',
        send_sms: 'true',
        allow_repeated_payments: 'false',
      }),
    });

    const data = await response.json();

    if (response.ok && data.success) {
      return {
        statusCode: 200,
        body: JSON.stringify({ success: true, payment_url: data.payment_request.longurl }),
      };
    } else {
      return { statusCode: 500, body: JSON.stringify({ error: data.message || 'Payment request failed' }) };
    }
  } catch (err) {
    console.error(err);
    return { statusCode: 500, body: JSON.stringify({ error: 'Server error' }) };
  }
};