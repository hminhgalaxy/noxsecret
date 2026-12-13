const { initializeApp, cert, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { firebaseConfig } = require("./config.cjs");
const auth = getAuth(
  initializeApp({
    credential: process.env.FIREBASE_ADMIN_JSON
      ? cert(JSON.parse(process.env.FIREBASE_ADMIN_JSON))
      : applicationDefault(),
    projectId: firebaseConfig.projectId,
  }),
);

module.exports = { auth };
