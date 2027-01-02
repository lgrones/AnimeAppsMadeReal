import { useEffect, useSyncExternalStore } from 'react';
import { Unread } from '@domain/unread';
import { useLive } from '@presentation/useLive';
import type { Room } from '@services/firebase';

const CHANGED = 'room-read-changed';

const keyOf = (room: Room): string => `${room.id}-read`;

const readId = (room: Room) => localStorage.getItem(keyOf(room));

const markRead = (room: Room, id: string) => {
    const before = readId(room);
    if (before !== null && id <= before) return;

    localStorage.setItem(keyOf(room), id);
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

/** How many messages in a public room are new to this browser. With the room open and in sight, they count as read. */
export const useRoomUnread = (room: Room, ownUid: string | null, isOpen: boolean): number => {
    const { messages } = useLive(room.feed);
    const lastRead = useSyncExternalStore(subscribe, () => readId(room));
    // Empty while nobody has written yet, so that the very first message counts as new.
    const newestId = messages && (messages.at(-1)?.id ?? '');
    // On the first visit everything is new, so nothing is.
    const isRead = isOpen || lastRead === null;

    useEffect(() => {
        if (newestId === null || !isRead) return;

        const mark = () => {
            if (document.visibilityState === 'visible') markRead(room, newestId);
        };

        mark();
        document.addEventListener('visibilitychange', mark);

        return () => document.removeEventListener('visibilitychange', mark);
    }, [room, newestId, isRead]);

    return Unread.count(messages ?? [], lastRead, ownUid);
};
