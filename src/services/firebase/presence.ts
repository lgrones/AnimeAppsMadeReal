import { onDisconnect, onValue, push, ref, remove, set as write } from 'firebase/database';
import { auth, db } from './client';
import { live } from '../live';

/** Whether the server can be reached right now. */
export const isConnected = live(false, set => onValue(ref(db, '.info/connected'), snapshot => set(snapshot.val() === true)));

/** The uids of everyone who has the messenger open. */
export const onlineUsers = live<ReadonlySet<string>>(new Set(), set =>
    onValue(ref(db, 'presence'), snapshot => set(new Set(Object.keys(snapshot.val() ?? {})))),
);

/** Every open tab and device has an entry of its own. Somebody is online until the last one is gone. */
const CONNECTION = push(ref(db, 'presence')).key;

const entryOf = (uid: string) => ref(db, `presence/${uid}/${CONNECTION}`);

let stopAnnouncing = () => {};

/** Shows this user as online, also after a lost connection comes back. */
export const announcePresence = (uid: string) => {
    stopAnnouncing();

    const own = entryOf(uid);

    stopAnnouncing = onValue(ref(db, '.info/connected'), snapshot => {
        if (snapshot.val() !== true) return;

        void onDisconnect(own).remove();
        void write(own, true);
    });
};

/** Has to run before switching accounts: afterwards the old entry is no longer ours to remove. */
export const withdrawPresence = () => {
    stopAnnouncing();

    if (auth.currentUser) void remove(entryOf(auth.currentUser.uid));
};
