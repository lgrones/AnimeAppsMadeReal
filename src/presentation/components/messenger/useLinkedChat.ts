import { useEffect, useSyncExternalStore } from 'react';
import type { Partner, PrivateChat } from '@domain/privateChat';
import { startAt } from './usePlace';

// What notifications link to, and the page About. Keep in sync with functions/src/business/notifications.
const KEY = '#chat=';
const ROOMS = ['public', 'ideas'] as const;
const REPORTS = '#reports';
const CHANGED = 'linked-chat-changed';

let waiting: string | null = null;

const setWaiting = (uid: string | null) => {
    waiting = uid;
    dispatchEvent(new Event(CHANGED));
};

const takeFromAddress = () => {
    if (location.hash === REPORTS) startAt({ kind: 'tab', tab: 'admin' });
    if (!location.hash.startsWith(KEY)) return;

    const linked = location.hash.slice(KEY.length);

    const room = ROOMS.find(name => name === linked);

    startAt(room ? { kind: room } : { kind: 'tab', tab: 'chats' });
    setWaiting(room ? null : linked);
};

const subscribe = (onChange: () => void) => {
    addEventListener(CHANGED, onChange);
    addEventListener('hashchange', takeFromAddress);
    takeFromAddress();

    return () => {
        removeEventListener(CHANGED, onChange);
        removeEventListener('hashchange', takeFromAddress);
    };
};

/** Opens the chat that a tapped notification leads to. A private one has to wait until the list of chats is there. */
export const useLinkedChat = (chats: PrivateChat[], onOpen: (partner: Partner) => void) => {
    const uid = useSyncExternalStore(subscribe, () => waiting);
    const partner = chats.find(chat => chat.partner.uid === uid)?.partner;

    useEffect(() => {
        if (!partner) return;

        setWaiting(null);
        onOpen(partner);
    }, [partner, onOpen]);
};
