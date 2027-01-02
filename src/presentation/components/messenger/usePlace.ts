import { useSyncExternalStore } from 'react';
import type { Partner } from '@domain/privateChat';

export type Tab = 'chats' | 'invite' | 'you' | 'admin';

/** What the app shows: one of its main screens, or a chat on top of them. */
export type Place =
    | { kind: 'tab'; tab: Tab }
    | { kind: 'public' }
    /** The room for ideas and news. */
    | { kind: 'ideas' }
    /** `by` is who opened the private chat. Anybody else who logs in here gets the public one. */
    | { kind: 'private'; by: string; partner: Partner };

interface View {
    place: Place;
    /** Whether going back stays in the app. */
    hasParent: boolean;
}

/** Visitors see the messenger first, not a list with one chat in it. */
const START: View = { place: { kind: 'public' }, hasParent: false };

const read = (): View => history.state?.view ?? START;

/**
 * Puts the list of chats behind a chat that the visit began in, so that swiping back or the back button of the phone
 * leads there. Only with the first tap or key: browsers skip entries that a page added without one.
 */
const addParent = () => {
    const { place, hasParent } = read();
    if (hasParent || place.kind === 'tab') return;

    history.replaceState({ view: { place: { kind: 'tab', tab: 'chats' }, hasParent: false } }, '');
    history.pushState({ view: { place, hasParent: true } }, '');
};

const subscribe = (onChange: () => void) => {
    addEventListener('popstate', onChange);
    addEventListener('click', addParent, { capture: true });
    addEventListener('keydown', addParent, { capture: true });

    return () => {
        removeEventListener('popstate', onChange);
        removeEventListener('click', addParent, { capture: true });
        removeEventListener('keydown', addParent, { capture: true });
    };
};

// The browser reports steps back and forward, but not entries we write ourselves.
const announce = () => dispatchEvent(new PopStateEvent('popstate'));

const open = (place: Place) => {
    history.pushState({ view: { place, hasParent: true } }, '');
    announce();
};

const switchTab = (tab: Tab) => {
    history.replaceState({ view: { place: { kind: 'tab', tab }, hasParent: read().hasParent } }, '');
    announce();
};

/** For links that lead into the app. They take the place of the address they came with. */
export const startAt = (place: Place) => {
    history.replaceState({ view: { place, hasParent: false } }, '', location.pathname);
    announce();
};

/** Leads back to the open room after leaving the site, see useLinkedChat.ts. From anywhere else, it is the public chat. */
export const addressOfPlace = () => (read().place.kind === 'ideas' ? '/#chat=ideas' : '/');

/** Leads to where a chat was opened from. That is the list of chats if the visit began in this chat. */
const back = () => {
    if (read().hasParent) history.back();
    else switchTab('chats');
};

/** The place is kept in the browser history. So it survives a reload, and the browser's back button works too. */
export const usePlace = () => ({ place: useSyncExternalStore(subscribe, read).place, open, switchTab, back });
