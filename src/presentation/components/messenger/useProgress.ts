import { useEffect, useState } from 'react';

/** On a busy computer a frame can take longer than a whole animation. It then runs slower, but is never skipped. */
const LONGEST_STEP_MS = 50;

export type Ease = (t: number) => number;

/** Starts fast and takes its time at the end. */
export const easeOut: Ease = t => 1 - (1 - t) ** 3;

/** Nearly even, with a soft end. Measured from the messages that arrive in the anime. */
export const sweepIn: Ease = t => 1 - (1 - t) ** 1.5;

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs from 0 to 1 every time `key` changes. */
export const useProgress = (key: string | null, duration: number, ease: Ease): number => {
    const [progress, setProgress] = useState({ key, value: 0 });

    useEffect(() => {
        const length = prefersReducedMotion() ? 0 : duration;
        let elapsed = 0;
        let previous: number | null = null;

        let frame = requestAnimationFrame(function step(now) {
            if (previous !== null) elapsed += Math.min(now - previous, LONGEST_STEP_MS);

            previous = now;

            const share = length === 0 ? 1 : Math.min(1, elapsed / length);

            setProgress({ key, value: ease(share) });

            if (share < 1) frame = requestAnimationFrame(step);
        });

        return () => cancelAnimationFrame(frame);
    }, [key, duration, ease]);

    return progress.key === key ? progress.value : 0;
};
