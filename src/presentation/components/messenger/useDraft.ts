import { useState } from 'react';

const drafts = new Map<string, string>();

/** The unsent text of one chat. It waits there while the user looks at something else. */
export const useDraft = (roomId: string) => {
    const [text, setText] = useState(() => drafts.get(roomId) ?? '');

    const update = (next: string) => {
        drafts.set(roomId, next);
        setText(next);
    };

    return [text, update] as const;
};
