import { initializeApp, cert, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { firebaseConfig } from "./public/config.js";
export const auth = getAuth(
  initializeApp({
    credential: process.env.FIREBASE_ADMIN_JSON
      ? cert(JSON.parse(process.env.FIREBASE_ADMIN_JSON))
      : applicationDefault(),
    projectId: firebaseConfig.projectId,
  }),
);
