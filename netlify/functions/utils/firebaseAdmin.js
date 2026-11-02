const admin = require("firebase-admin");

function getFirebaseAdmin() {
  if (admin.apps.length > 0) {
    return admin;
  }

  const serviceAccountValue =
    process.env.FIREBASE_SERVICE_ACCOUNT ||
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

  const projectId = process.env.FIREBASE_PROJECT_ID;

  if (!serviceAccountValue || !projectId) {
    throw new Error(
      "Firebase Admin environment variables are not configured."
    );
  }

  let serviceAccount;

  try {
    serviceAccount = JSON.parse(serviceAccountValue);
  } catch {
    throw new Error(
      "Firebase service account environment variable is not valid JSON."
    );
  }

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId,
  });

  return admin;
}

function getFirestore() {
  return getFirebaseAdmin().firestore();
}

module.exports = {
  getFirebaseAdmin,
  getFirestore,
};