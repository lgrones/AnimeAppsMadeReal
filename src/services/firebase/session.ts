import { type User, onAuthStateChanged, signInAnonymously, signOut } from 'firebase/auth';
import { onValue, ref } from 'firebase/database';
import type { Session } from '@domain/session';
import { auth, db } from './client';
import { Errors } from '../errors';
import { live } from '../live';
import { announcePresence } from './presence';

type Member = Extract<Session, { kind: 'member' }>;

/** Follows name, admin and ban status of one member. Reports only once all three are known. */
const followMember = (uid: string, set: (session: Session) => void) => {
    const known: Partial<Member> = {};

    const update = (part: Partial<Member>) => {
        Object.assign(known, part);

        const { name, isAdmin, isBanned } = known;
        if (name === undefined || isAdmin === undefined || isBanned === undefined) return;

        set({ kind: 'member', uid, name, isAdmin, isBanned });
    };

    const stops = [
        onValue(ref(db, `profiles/${uid}/name`), snapshot => update({ name: snapshot.val() })),
        onValue(ref(db, `admins/${uid}`), snapshot => update({ isAdmin: snapshot.val() === true })),
        onValue(ref(db, `bans/${uid}`), snapshot => update({ isBanned: snapshot.exists() })),
    ];

    return () => stops.forEach(stop => stop());
};

/** Logs out if the saved login is worthless, e.g. after the emulators were restarted. Firebase would try it again forever. */
const dropInvalidLogin = async (user: User) => {
    try {
        await user.getIdToken();
    } catch (error) {
        const isInvalid = error instanceof Error && 'code' in error && error.code === 'auth/invalid-refresh-token';

        if (isInvalid && auth.currentUser === user) await signOut(auth);
    }
};

/** As long as the other tabs take to notice a login in this one. */
const NOTICE_MS = 1_500;

/**
 * Guests get an anonymous account, so they count as online. Only one tab at a time: otherwise each of them would
 * count as somebody else, and a late one could replace the login of a member.
 */
const logInAsGuest = () =>
    navigator.locks.request('guest-login', async () => {
        if (auth.currentUser) return;

        await signInAnonymously(auth);
        await new Promise(resolve => { setTimeout(resolve, NOTICE_MS); });
    });

export const session = live<Session>({ kind: 'loading' }, set => {
    let stopFollowing = () => {};

    const stopAuth = onAuthStateChanged(auth, user => {
        stopFollowing();
        stopFollowing = () => {};

        if (!user) {
            // Reading works without an account.
            set({ kind: 'guest' });
            logInAsGuest().catch((error: unknown) => Errors.note('Guest will not count as online', error));

            return;
        }

        void dropInvalidLogin(user);
        announcePresence(user.uid);

        if (user.isAnonymous) {
            set({ kind: 'guest' });
        } else {
            set({ kind: 'loading' });
            stopFollowing = followMember(user.uid, set);
        }
    });

    return () => {
        stopFollowing();
        stopAuth();
    };
});
