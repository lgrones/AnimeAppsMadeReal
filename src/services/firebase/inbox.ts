import { type DataSnapshot, onValue, ref, set as write } from 'firebase/database';
import { PrivateChat } from '@domain/privateChat';
import { db } from './client';
import { type Live, live } from '../live';

const toChat = (snapshot: DataSnapshot): PrivateChat => {
    const { uid, name, fairy, last, since, unread, isWaiting, isBlocked, isMuted } = snapshot.val();

    return {
        id: snapshot.key ?? '',
        partner: { uid, name, fairy: fairy ?? null },
        last: last ?? null,
        since: since ?? 0,
        unread: unread ?? 0,
        isWaiting: isWaiting === true,
        isBlocked: isBlocked === true,
        isMuted: isMuted === true,
    };
};

const NO_CHATS = live<PrivateChat[] | null>([], () => () => {});

const inboxes = new Map<string, Live<PrivateChat[] | null>>();

/** All private chats of a member, newest first, null until the first answer from the server. Guests have none. */
export const inbox = (uid: string | null): Live<PrivateChat[] | null> => {
    if (!uid) return NO_CHATS;

    const found = inboxes.get(uid) ?? live<PrivateChat[] | null>(null, set =>
        onValue(ref(db, `inbox/${uid}`), snapshot => {
            const chats: PrivateChat[] = [];

            snapshot.forEach(child => {
                chats.push(toChat(child));
            });

            set(PrivateChat.newestFirst(chats));
        }),
    );

    inboxes.set(uid, found);

    return found;
};

/** For all devices of this member. */
export const mute = (uid: string, chatId: string, isMuted: boolean) => write(ref(db, `inbox/${uid}/${chatId}/isMuted`), isMuted || null);

export const markRead = (uid: string, chatId: string) => write(ref(db, `inbox/${uid}/${chatId}/unread`), 0);
