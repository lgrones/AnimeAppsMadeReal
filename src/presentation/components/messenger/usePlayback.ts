import { useState } from 'react';
import type { Message } from '@domain/message';
import { Playback, type Step } from '@domain/playback';
import { easeOut, sweepIn, useProgress } from './useProgress';

interface State {
    step: Step;
    number: number;
    /** Messages that have been on screen before don't have to arrive again. */
    seen: ReadonlySet<string>;
    /** The chat is open and up to date. From now on, messages arrive one by one. */
    hasEntered: boolean;
}

const NOTHING: State = { step: Playback.enter([]), number: 0, seen: new Set(), hasEntered: false };

const follow = ({ number, seen, hasEntered }: State, step: Step): State => ({
    step, number: number + 1, seen: new Set([...seen, ...step.to.map(message => message.id)]), hasEntered,
});

/**
 * Plays all changes of the chat one after another, up to the message `endId`. Waits while someone scrolls by hand.
 * What came before the chat was opened is simply there, also if it takes a moment until the server has sent it.
 */
export const usePlayback = (messages: Message[], isCurrent: boolean, endId: string | null, isHeld: boolean) => {
    const [state, setState] = useState(NOTHING);
    const { step, number, seen, hasEntered } = state;
    const progress = useProgress(String(number), step.duration, Playback.arrivalOf(step) ? sweepIn : easeOut);

    const isReady = !isHeld && (progress === 1 || number === 0 || !hasEntered);
    const next = isReady ? Playback.next(step.to, messages, endId, seen) : null;

    if (next) setState(follow({ ...state, hasEntered: hasEntered || isCurrent }, hasEntered ? next : Playback.enter(messages)));
    else if (isCurrent && !hasEntered) setState({ ...state, hasEntered: true });

    /** Goes on from where someone has scrolled to by hand. */
    const restAt = (id: string) => setState(current => follow(current, Playback.rest(messages, id)));

    return { step, number, progress, seen, restAt };
};
