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

/** Plays all changes of the chat one after another, up to the message `endId`. */
export const usePlayback = (messages: Message[], endId: string | null) => {
    const [state, setState] = useState(NOTHING);
    const { step, number, seen } = state;
    const progress = useProgress(String(number), step.duration);

    const next = progress === 1 || number === 0 ? Playback.next(step.to, messages, endId, seen) : null;

    if (next) setState({ step: next, number: number + 1, seen: new Set([...seen, ...next.to.map(message => message.id)]) });

    return { ...step, number, progress, seen };
};
