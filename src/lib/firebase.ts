import { initializeApp, getApps, getApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const auth = firebaseConfig.apiKey
  ? getAuth(getApps().length ? getApp() : initializeApp(firebaseConfig))
  : null;

export async function signInWithGoogle() {
  if (!auth) throw new Error('Google sign-in is disabled in this demo.');
  return signInWithPopup(auth, new GoogleAuthProvider());
}

export async function getOptionalIdToken(): Promise<string | null> {
  if (!auth) return null;
  await auth.authStateReady();
  return auth.currentUser?.getIdToken().catch(() => null) ?? null;
}
