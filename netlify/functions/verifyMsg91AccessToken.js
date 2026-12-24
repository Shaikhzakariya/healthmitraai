const MSG91_VERIFY_URL = 'https://api.msg91.com/api/v5/widget/verifyAccessToken';
const REQUEST_TIMEOUT_MS = 8000;

async function callMsg91Verify(authkey, accessToken) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(MSG91_VERIFY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        authkey,
        'access-token': accessToken,
      }),
      signal: controller.signal,
    });

    const rawText = await res.text();
    let data = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = null;
    }

    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json' };

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ success: false, message: 'Method not allowed' }),
    };
  }

  const authkey = process.env.MSG91_AUTH_KEY;
  if (!authkey) {
    console.error('Missing MSG91_AUTH_KEY environment variable');
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ success: false, message: 'Server configuration error.' }),
    };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return {
      statusCode: 422,
      headers,
      body: JSON.stringify({ success: false, message: 'Invalid JSON request body.' }),
    };
  }

  const accessToken = String(body.accessToken || '').trim();
  const normalizedPhone = String(body.phone || '').trim();

  if (!accessToken || !/^91[6-9]\d{9}$/.test(normalizedPhone)) {
    return {
      statusCode: 422,
      headers,
      body: JSON.stringify({ success: false, message: 'Invalid verification details.' }),
    };
  }

  try {
    let response = await callMsg91Verify(authkey, accessToken);

    // Retry once on transient upstream 5xx or unparseable gateway response
    if (response.status >= 500 || !response.data) {
      response = await callMsg91Verify(authkey, accessToken);
    }

    if (!response.ok || !response.data) {
      const statusCode =
        response.status === 401 || response.status === 403 || response.status === 422
          ? response.status
          : 502;
      return {
        statusCode,
        headers,
        body: JSON.stringify({ success: false, message: 'Token verification failed.' }),
      };
    }

    const verifiedPhone = String(response.data.message || '').trim();
    const isMatch =
      response.data.type === 'success' && verifiedPhone === normalizedPhone;

    if (!isMatch) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({
          success: false,
          verified: false,
          message: 'OTP verification did not match mobile number.',
        }),
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        verified: true,
        phone: verifiedPhone,
      }),
    };
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    console.error('verifyMsg91AccessToken error:', isTimeout ? 'Request timeout' : err?.message);
    return {
      statusCode: isTimeout ? 504 : 502,
      headers,
      body: JSON.stringify({
        success: false,
        message: isTimeout
          ? 'Verification timed out. Please try again.'
          : 'Unable to reach OTP verification service.',
      }),
    };
  }
};