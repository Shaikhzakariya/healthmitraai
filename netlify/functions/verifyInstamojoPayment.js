// .netlify/functions/verifyInstamojoPayment.js
// Optional: Verifies payment status using Instamojo API.

const fetch = require('node-fetch');

exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { payment_id, payment_request_id } = body;

    if (!payment_id || !payment_request_id) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Missing payment IDs' }) };
    }

    const INSTAMOJO_API_KEY = process.env.INSTAMOJO_API_KEY;
    const INSTAMOJO_AUTH_TOKEN = process.env.INSTAMOJO_AUTH_TOKEN;
    const INSTAMOJO_URL = process.env.INSTAMOJO_MODE === 'test' 
      ? `https://test.instamojo.com/api/1.1/payment-requests/${payment_request_id}/` 
      : `https://www.instamojo.com/api/1.1/payment-requests/${payment_request_id}/`;

    const response = await fetch(INSTAMOJO_URL, {
      method: 'GET',
      headers: {
        'X-Api-Key': INSTAMOJO_API_KEY,
        'X-Auth-Token': INSTAMOJO_AUTH_TOKEN,
      },
    });

    const data = await response.json();

    if (response.ok && data.success && data.payment_request.payments[payment_id].status === 'Successful') {
      return {
        statusCode: 200,
        body: JSON.stringify({ success: true, status: 'Successful' }),
      };
    } else {
      return { statusCode: 400, body: JSON.stringify({ error: data.message || 'Payment not successful' }) };
    }
  } catch (err) {
    console.error(err);
    return { statusCode: 500, body: JSON.stringify({ error: 'Server error' }) };
  }
};