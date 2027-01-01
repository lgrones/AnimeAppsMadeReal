import { useSyncExternalStore } from 'react';

const CHANGED = 'draft-changed';

const drafts = new Map<string, string>();

const subscribe = (onChange: () => void) => {
    addEventListener(CHANGED, onChange);

    return () => removeEventListener(CHANGED, onChange);
};

const set = (key: string, text: string) => {
    drafts.set(key, text);
    dispatchEvent(new Event(CHANGED));
};

/** Puts back what could not be sent, in front of whatever has been typed since. */
const restore = (key: string, unsent: string) => set(key, [unsent, drafts.get(key)].filter(Boolean).join('\n'));

/** The unsent text of one chat, or of an edit. It waits there while the user looks at something else. */
export const useDraft = (key: string) => {
    const text = useSyncExternalStore(subscribe, () => drafts.get(key) ?? '');

    return {
        text,
        setText: (next: string) => set(key, next),
        restore: (unsent: string) => restore(key, unsent),
    };
};
