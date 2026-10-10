import { getApp, getApps, initializeApp, type FirebaseOptions } from '@firebase/app';
import { getAuth, type Auth } from '@firebase/auth';

export function getFirebaseConfig(): FirebaseOptions | null {
  const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim();
  const authDomain = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const appId = process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim();
  if (!apiKey || !authDomain || !projectId || !appId) return null;

  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
    measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID?.trim() || undefined,
  };
}

export function isFirebaseConfigured() {
  return getFirebaseConfig() !== null;
}

let authInstance: Auth | null = null;

export function getFirebaseAuth(): Auth {
  const config = getFirebaseConfig();
  if (!config) {
    throw new Error('Firebase is not configured. Add EXPO_PUBLIC_FIREBASE_* keys to your .env file.');
  }

  const app = getApps().length ? getApp() : initializeApp(config);
  if (!authInstance) {
    authInstance = getAuth(app);
  }
  return authInstance;
}
