import { useMemo, useState } from 'react';
import type { Message } from '@domain/message';
import { useProgress } from './useProgress';

const SWEEP_MS = 500;
const QUICK_SWEEP_MS = 250;
/** From this many waiting messages on, they arrive quicker. */
const BUSY = 3;
const MAX_WAITING = 10;

interface Shown {
    ids: ReadonlySet<string>;
    /** Everything before this message was loaded later by scrolling back, and doesn't have to arrive. */
    oldestId: string;
    arrivingId: string | null;
    duration: number;
}

/**
 * Lets new messages arrive one after another, so none cuts off the animation of the one before. When
 * people write at the same moment, a message can also land before one that is already there.
 *
 * After a long time in a background tab only the last few are played, the others are simply there.
 */
export const useArrivals = (messages: Message[]) => {
    const [shown, setShown] = useState<Shown | null>(null);
    const progress = useProgress(shown ? (shown.arrivingId ?? shown.oldestId) : null, shown?.duration ?? SWEEP_MS);

    const arrived = useMemo(() => messages.filter(({ id }) => !shown || shown.ids.has(id) || id < shown.oldestId), [messages, shown]);

    const [oldest] = messages;
    if (!shown && oldest) setShown({ ids: new Set(messages.map(message => message.id)), oldestId: oldest.id, arrivingId: null, duration: SWEEP_MS });

    if (shown && progress === 1 && arrived.length < messages.length) {
        const waiting = messages.filter(message => !arrived.includes(message)).map(message => message.id);
        const next = waiting.slice(0, Math.max(1, waiting.length - MAX_WAITING + 1));

        setShown({
            ...shown,
            ids: new Set([...shown.ids, ...next]),
            arrivingId: next.at(-1) ?? null,
            duration: waiting.length > BUSY ? QUICK_SWEEP_MS : SWEEP_MS,
        });
    }

    return {
        arrived,
        /** null while the page opens and everything arrives at once. */
        arrivingId: shown?.arrivingId ?? null,
        /** 1 when a message starts to arrive, 0 once it is in place. */
        remaining: 1 - progress,
    };
};
