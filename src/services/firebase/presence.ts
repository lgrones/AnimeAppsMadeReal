import { onDisconnect, onValue, ref, remove, set as write } from 'firebase/database';
import { auth, db } from './client';
import { live } from './live';

/** How many people have the messenger open. */
export const onlineCount = live(0, set => onValue(ref(db, 'presence'), snapshot => set(snapshot.size)));

let stopAnnouncing = () => {};

/** Shows this user as online, also after a lost connection comes back. */
export const announcePresence = (uid: string) => {
    stopAnnouncing();

    const own = ref(db, `presence/${uid}`);

    stopAnnouncing = onValue(ref(db, '.info/connected'), snapshot => {
        if (snapshot.val() !== true) return;

        void onDisconnect(own).remove();
        void write(own, true);
    });
};

/** Has to run before switching accounts: afterwards the old entry is no longer ours to remove. */
export const withdrawPresence = () => {
    stopAnnouncing();

    if (auth.currentUser) void remove(ref(db, `presence/${auth.currentUser.uid}`));
};
