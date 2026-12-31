import { useSyncExternalStore } from 'react';
import { Invite } from '@domain/invite';

const KEY = 'invite';
const CHANGED = 'invite-changed';

const set = (code: string | null) => {
    if (code) sessionStorage.setItem(KEY, code);
    else sessionStorage.removeItem(KEY);

    dispatchEvent(new Event(CHANGED));
};

/** Moves the code from the address into the session, where it survives the detour to AniList's login page. */
const takeFromAddress = () => {
    const code = Invite.fromHash(location.hash);
    if (!code) return;

    history.replaceState(history.state, '', location.pathname);
    set(code);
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

/** The code of an invitation that waits for an answer. */
export const usePendingInvite = () => [useSyncExternalStore(subscribe, () => sessionStorage.getItem(KEY)), set] as const;
