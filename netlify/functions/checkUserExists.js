const admin = require('firebase-admin');

// --- 1. Initialize Firebase Admin ---
if (!admin.apps.length) {
  try {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
  } catch (error) {
    console.error("Firebase Admin Init Error:", error);
  }
}

// Get reference to Firestore
const db = admin.firestore();

exports.handler = async (event, context) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { email, phone } = JSON.parse(event.body);
    let errorMessages = [];
    let exists = false;

    // --- 2. Check Email (Keep checking Auth for Email) ---
    // Since your screenshot shows emails ARE in Auth, this is still the best place to check email.
    if (email) {
      try {
        await admin.auth().getUserByEmail(email);
        exists = true;
        errorMessages.push("Email is already registered.");
      } catch (e) {
        if (e.code !== 'auth/user-not-found') console.error("Email Check Error:", e);
      }
    }

    // --- 3. Check Phone (UPDATED: Check Firestore Database) ---
    // We look inside the 'users' collection instead of Auth
    if (phone) {
      try {
        // Ensure strictly 10 digits for database comparison 
        // (Assumes you saved them as 10 digits in Firestore. If you saved them with +91, adjust accordingly)
        const cleanPhone = phone.toString().replace(/\D/g, '').slice(-10);

        // QUERY FIRESTORE
        // We check two common formats just to be safe: 10 digit and +91 format
        const usersRef = db.collection('users');
        
        // Run two queries: one for raw number, one for +91 number
        const snapshotRaw = await usersRef.where('phone', '==', cleanPhone).get();
        const snapshotFormatted = await usersRef.where('phone', '==', '+91' + cleanPhone).get();

        if (!snapshotRaw.empty || !snapshotFormatted.empty) {
            exists = true;
            errorMessages.push("Phone number is already registered.");
        }

      } catch (e) {
        console.error("Firestore Phone Check Error:", e);
        // Don't crash the whole request if DB check fails, but log it
      }
    }

    // --- 4. Return Result ---
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        exists: exists,
        message: errorMessages.join(" ") || "User does not exist." 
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