import axios from "axios";

export async function handler() {
  try {
    const response = await axios.post(
      "https://cpaas.messagecentral.com/auth/v1/authentication/token",
      null,
      {
        params: {
          customerId: process.env.MC_CUSTOMER_ID,
          key: process.env.MC_API_KEY,
          scope: "NEW",
        },
      }
    );

    return {
      statusCode: 200,
      body: JSON.stringify({
        authToken: response.data.data.authToken,
      }),
    };
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Token generation failed" }),
    };
  }
}
