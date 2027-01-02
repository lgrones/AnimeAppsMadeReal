import { useEffect } from 'react';
import { Playback, type Step } from '@domain/playback';
import { Sound } from '@services/sound';

/** Plays a sound while a message from somebody else slides in. `number` tells one step from the next. */
export const useArrivalSound = (step: Step, number: number, ownUid: string | null) => {
    const arrival = Playback.arrivalOf(step);
    const isFromOthers = arrival !== null && arrival.uid !== ownUid;

    useEffect(() => {
        if (!isFromOthers) return undefined;

        // Together with the first frame of the animation. In a background tab, both wait until somebody is back.
        const frame = requestAnimationFrame(Sound.playArrival);

        return () => cancelAnimationFrame(frame);
    }, [number, isFromOthers]);
};
