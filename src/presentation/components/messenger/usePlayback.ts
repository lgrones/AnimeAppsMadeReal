import { useState } from 'react';
import type { Message } from '@domain/message';
import { Playback, type Step } from '@domain/playback';
import { useProgress } from './useProgress';

interface State {
    step: Step;
    number: number;
    /** Messages that have been on screen before don't have to arrive again. */
    seen: ReadonlySet<string>;
}

const NOTHING: State = { step: { from: [], to: [], duration: 0, isScrolling: false }, number: 0, seen: new Set() };

const follow = ({ number, seen }: State, step: Step): State => ({
    step, number: number + 1, seen: new Set([...seen, ...step.to.map(message => message.id)]),
});

/** Plays all changes of the chat one after another, up to the message `endId`. Waits while someone scrolls by hand. */
export const usePlayback = (messages: Message[], endId: string | null, isHeld: boolean) => {
    const [state, setState] = useState(NOTHING);
    const { step, number, seen } = state;
    const progress = useProgress(String(number), step.duration);

    const next = !isHeld && (progress === 1 || number === 0) ? Playback.next(step.to, messages, endId, seen) : null;

    if (next) setState(follow(state, next));

    /** Goes on from where someone has scrolled to by hand. */
    const restAt = (id: string) => setState(current => follow(current, Playback.rest(messages, id)));

    return { step, number, progress, seen, restAt };
};
