import { useEffect, useSyncExternalStore } from 'react';
import { Unread } from '@domain/unread';
import { useLive } from '@presentation/useLive';
import { Chat } from '@services/firebase';

const KEY = 'public-read';
const CHANGED = 'public-read-changed';

const readId = () => localStorage.getItem(KEY);

const markRead = (id: string) => {
    if (id <= (readId() ?? '')) return;

    localStorage.setItem(KEY, id);
    dispatchEvent(new Event(CHANGED));
};

const subscribe = (onChange: () => void) => {
    addEventListener(CHANGED, onChange);
    // From other tabs.
    addEventListener('storage', onChange);

    return () => {
        removeEventListener(CHANGED, onChange);
        removeEventListener('storage', onChange);
    };
};

/** How many messages in the public chat are new to this browser. With the chat open and in sight, they count as read. */
export const usePublicUnread = (ownUid: string | null, isOpen: boolean): number => {
    const { messages } = useLive(Chat.publicRoom.feed);
    const lastRead = useSyncExternalStore(subscribe, readId);
    const newestId = messages?.at(-1)?.id;
    // On the first visit everything is new, so nothing is.
    const isRead = isOpen || lastRead === null;

    useEffect(() => {
        if (!newestId || !isRead) return;

        const mark = () => {
            if (document.visibilityState === 'visible') markRead(newestId);
        };

        mark();
        document.addEventListener('visibilitychange', mark);

        return () => document.removeEventListener('visibilitychange', mark);
    }, [newestId, isRead]);

    return Unread.count(messages ?? [], lastRead, ownUid);
};
