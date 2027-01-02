import { GoogleAuthProvider, signInWithCredential, signInWithCustomToken, signInWithPopup, signOut } from 'firebase/auth';
import { anilistLogin, deleteAccount } from './calls';
import { auth, usesEmulators } from './client';
import { forgetDevice } from './notifications';
import { restorePresence, withdrawPresence } from './presence';

// Public. Keep in sync with functions/.env.aniapps-40fe8.
const CLIENT_ID = '62488';
const STATE_KEY = 'anilist-state';
const NAME_KEY = 'suggested-name';
const RETURN_KEY = 'login-return';

/** Switches accounts. If the login fails or is cancelled, the current user is announced as online again. */
const switchAccount = async (login: () => Promise<unknown>) => {
    withdrawPresence();

    try {
        await login();
    } catch (error) {
        restorePresence();

        throw error;
    }
};

/** Somebody who closes the login window has changed their mind. That is nothing to complain about. */
const CHANGED_MIND = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];

export const loginWithGoogle = async () => {
    try {
        await switchAccount(() => signInWithPopup(auth, new GoogleAuthProvider()));
    } catch (error) {
        const code = error instanceof Error && 'code' in error ? String(error.code) : '';
        if (CHANGED_MIND.includes(code)) return;

        throw code === 'auth/popup-blocked' ? Object.assign(new Error('The login window was blocked', { cause: error }), { details: { reason: 'popup-blocked' } }) : error;
    }
};

/** The emulators only make up accounts, and the button for a test user does that without a second window. */
export const hasGoogleLogin = !usesEmulators;

/** AniList only sends people back to the real site, so this can't work in dev. */
export const hasAnilistLogin = !usesEmulators;

/** Leaves for AniList, which sends the user back to /anilist with a one-time code. From there it goes on to `returnTo`. */
export const startAnilistLogin = (returnTo: string) => {
    const state = crypto.randomUUID();

    sessionStorage.setItem(STATE_KEY, state);
    sessionStorage.setItem(RETURN_KEY, returnTo);

    const address = new URL('https://anilist.co/api/v2/oauth/authorize');

    address.search = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: `${location.origin}/anilist`,
        response_type: 'code',
        state,
    }).toString();

    location.assign(address);
};

/** Where the login with AniList was started. */
export const anilistLoginStart = () => sessionStorage.getItem(RETURN_KEY) ?? '/';

export const finishAnilistLogin = async (params: URLSearchParams) => {
    const expected = sessionStorage.getItem(STATE_KEY);

    sessionStorage.removeItem(STATE_KEY);

    const code = params.get('code');

    // The state proves that this browser started the login, not a link somebody else prepared.
    if (!code || !expected || params.get('state') !== expected) throw Object.assign(new Error('AniList login without matching state'), { details: { reason: 'anilist-failed' } });

    const { token, suggestedName } = await anilistLogin({ code });

    sessionStorage.setItem(NAME_KEY, suggestedName);
    await switchAccount(() => signInWithCustomToken(auth, token));
};

export const suggestedName = () => sessionStorage.getItem(NAME_KEY) ?? '';

export const logout = async () => {
    await forgetDevice();
    withdrawPresence();
    await signOut(auth);
};

export const deleteOwnAccount = async () => {
    await forgetDevice();
    await deleteAccount({});
    withdrawPresence();
    await signOut(auth);
};

/** Only works with the emulators, which accept made-up Google accounts. */
export const loginAsTestUser = usesEmulators
    ? (id: string) =>
          switchAccount(() =>
              signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: id, email: `${id}@example.com`, email_verified: true }))),
          )
    : null;
