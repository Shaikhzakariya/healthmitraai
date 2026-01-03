const crypto = require('crypto');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  const body = new URLSearchParams(event.body);
  const mac_provided = body.get('mac');
  const data = [];
  for (const [key, value] of body.entries()) {
    if (key !== 'mac') data.push(value);
  }
  data.sort();
  const salt = process.env.INSTAMOJO_SALT;
  const mac_calculated = crypto.createHmac('sha1', salt).update(data.join('|')).digest('hex');

  if (mac_calculated !== mac_provided) {
    return { statusCode: 400, body: 'Invalid MAC' };
  }

  const status = body.get('status');
  const payment_id = body.get('payment_id');
  const payment_request_id = body.get('payment_request_id');

  if (status === 'Credit') {
    // Here you can directly register the user if you stored pending data elsewhere,
    // or mark payment as successful in your DB.
    // For simplicity with sessionStorage flow, we rely on redirect, but webhook is backup.
    console.log('Payment successful via webhook:', payment_id);
  }

  return { statusCode: 200, body: 'OK' };
};