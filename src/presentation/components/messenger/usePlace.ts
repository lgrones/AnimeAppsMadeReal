import { useSyncExternalStore } from 'react';
import type { Partner } from '@domain/privateChat';

/** What the phone shows. */
export type Place =
    | { kind: 'public' }
    | { kind: 'chats' }
    /** `by` is who opened the private chat. Anybody else who logs in here gets the public one. */
    | { kind: 'private'; by: string; partner: Partner };

const PUBLIC: Place = { kind: 'public' };

const read = (): Place => history.state?.place ?? PUBLIC;

const subscribe = (onChange: () => void) => {
    addEventListener('popstate', onChange);

    return () => removeEventListener('popstate', onChange);
};

// The browser reports steps back and forward, but not entries we write ourselves.
const announce = () => dispatchEvent(new PopStateEvent('popstate'));

/** From everywhere else, the public chat is always just one step back. */
const go = (place: Place) => {
    const isPublic = read().kind === 'public';

    if (place.kind === 'public') {
        if (!isPublic) history.back();

        return;
    }

    if (isPublic) history.pushState({ place }, '');
    else history.replaceState({ place }, '');

    announce();
};

/** The place is kept in the browser history. So it survives a reload, and the back button leads to the public chat. */
export const usePlace = () => [useSyncExternalStore(subscribe, read), go] as const;
