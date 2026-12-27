import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';

// Firebase web config is public by design; access is controlled by the security rules.
const firebaseConfig = {
  apiKey: 'AIzaSyDpOp2BS7w0EbWlgcv0-1W3RTVBQkSyirM',
  authDomain: 'tresure-hunt-6a7b6.firebaseapp.com',
  projectId: 'tresure-hunt-6a7b6',
  storageBucket: 'tresure-hunt-6a7b6.firebasestorage.app',
  messagingSenderId: '264941404723',
  appId: '1:264941404723:web:294a205e04b8db8dd5d946',
  measurementId: 'G-8HVL355N13',
};

export const APP_URL = 'https://tresure-hunt-6a7b6.web.app';

// `npm run dev:emulators` runs the app against local emulators instead of production.
const useEmulators = import.meta.env.VITE_USE_EMULATORS === 'true';

export const app = initializeApp(useEmulators ? { ...firebaseConfig, projectId: 'demo-tresure-hunt-6a7b6' } : firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  // Same cache in emulator mode as in production, so tests see the same behaviour.
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
export const storage = getStorage(app);

if (useEmulators) {
  const host = window.location.hostname;
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectStorageEmulator(storage, host, 9199);
}