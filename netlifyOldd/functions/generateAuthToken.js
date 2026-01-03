// netlify/functions/generateAuthToken.js
export async function handler(event) {
  const customerId = process.env.MESSAGE_CENTRAL_CUST_ID;
  const passKey = process.env.MESSAGE_CENTRAL_PASS_KEY;

  if (!customerId || !passKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Missing env vars for Message Central" }),
    };
  }

  const url = `https://cpaas.messagecentral.com/auth/v1/authentication/token?customerId=${customerId}&key=${passKey}&scope=NEW&country=91`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'accept': '*/*' },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Token gen failed: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    if (data.status !== 200 || !data.token) {
      throw new Error("Invalid token response");
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ token: data.token }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
}