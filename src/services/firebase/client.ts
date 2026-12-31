import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { forceWebSockets, getDatabase } from 'firebase/database';
import { getFunctions } from 'firebase/functions';

/** `pnpm dev` always talks to the local emulators, never to the live chat. */
export const usesEmulators = import.meta.env.DEV;

// These values are public by design. Access is controlled by the database rules and the functions.
const app = initializeApp(
    usesEmulators
        ? { apiKey: 'demo', projectId: 'demo-aniapps' }
        : {
              apiKey: 'AIzaSyCgnWaBgOB9BcErEbDl5ktIkX9VcVsYhCk',
              authDomain: 'aniapps-40fe8.firebaseapp.com',
              projectId: 'aniapps-40fe8',
              appId: '1:267977278899:web:33e86d1b26c2742c13f7c6',
          },
);

// The dev server passes these requests on to the emulators, see astro.config.mjs.
export const auth = getAuth(app);

if (usesEmulators) connectAuthEmulator(auth, location.origin, { disableWarnings: true });

// The fallback to long polling would leave the dev server: the emulator sends the browser to its own
// address, which has no certificate.
if (usesEmulators) forceWebSockets();

export const db = getDatabase(
    app,
    usesEmulators
        ? `${location.origin}?ns=demo-aniapps-default-rtdb`
        : 'https://aniapps-40fe8-default-rtdb.europe-west1.firebasedatabase.app',
);

export const functions = getFunctions(app, usesEmulators ? `${location.origin}/demo-aniapps/europe-west1` : 'europe-west1');
