const admin = require('firebase-admin');

// --- 1. Initialize Firebase Admin safely ---
if (!admin.apps.length) {
  try {
    // We read the sensitive keys from the Environment Variable
    // This keeps your keys safe and out of your code files
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
  } catch (error) {
    console.error("Firebase Admin Init Error:", error);
  }
}

exports.handler = async (event, context) => {
  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { email, phone } = JSON.parse(event.body);
    let userExists = false;
    let message = "";

    // --- 2. Check by Email ---
    if (email) {
      try {
        await admin.auth().getUserByEmail(email);
        userExists = true; // Success means user exists
        message = "Account already exists with this email.";
      } catch (e) {
        // 'auth/user-not-found' is the only error that means "User is new"
        if (e.code !== 'auth/user-not-found') {
          console.error("Email Check Error:", e);
        }
      }
    }

    // --- 3. Check by Phone (only if email check didn't find them) ---
    if (!userExists && phone) {
      try {
        // Format phone to E.164 (e.g., +919876543210)
        // Adjust default country code (+91) if needed
        let formattedPhone = phone.toString();
        if (!formattedPhone.startsWith('+')) {
            formattedPhone = `+91${formattedPhone}`; 
        }

        await admin.auth().getUserByPhoneNumber(formattedPhone);
        userExists = true;
        message = "Account already exists with this phone number.";
      } catch (e) {
        if (e.code !== 'auth/user-not-found') {
           console.error("Phone Check Error:", e);
        }
      }
    }

    // --- 4. Return the result ---
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        exists: userExists,
        message: message
      }),
    };

  } catch (error) {
    console.error("Server Error:", error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Internal Server Error" }),
    };
  }
};