import { useEffect, useSyncExternalStore } from 'react';
import type { Partner, PrivateChat } from '@domain/privateChat';
import { startAt } from './usePlace';

// What notifications link to. Keep in sync with functions/src/business/notifications.
const KEY = '#chat=';
const PUBLIC = 'public';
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

    startAt(linked === PUBLIC ? { kind: 'public' } : { kind: 'tab', tab: 'chats' });
    setWaiting(linked === PUBLIC ? null : linked);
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
