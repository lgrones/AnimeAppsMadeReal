import { useSyncExternalStore } from 'react';

const CHANGED = 'draft-changed';
const PREFIX = 'draft ';

const read = (key: string): string => localStorage.getItem(PREFIX + key) ?? '';

const announce = () => dispatchEvent(new Event(CHANGED));

const subscribe = (onChange: () => void) => {
    addEventListener(CHANGED, onChange);

    return () => removeEventListener(CHANGED, onChange);
};

const set = (key: string, text: string) => {
    if (text) localStorage.setItem(PREFIX + key, text);
    else localStorage.removeItem(PREFIX + key);

    announce();
};

/** Puts back what could not be sent, in front of whatever has been typed since. */
const restore = (key: string, unsent: string) => set(key, [unsent, read(key)].filter(Boolean).join('\n'));

/** For logging out. The next person here must not find what was meant for a private chat. */
export const forgetDrafts = () => {
    for (const key of Object.keys(localStorage)) {
        if (key.startsWith(PREFIX)) localStorage.removeItem(key);
    }

    announce();
};

/** The unsent text of one chat, or of an edit. It waits there while the user looks at something else, also after a reload. */
export const useDraft = (key: string) => {
    const text = useSyncExternalStore(subscribe, () => read(key));

    return {
        text,
        setText: (next: string) => set(key, next),
        restore: (unsent: string) => restore(key, unsent),
    };
};
