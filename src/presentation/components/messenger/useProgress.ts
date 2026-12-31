import { useEffect, useState } from 'react';

/** On a busy computer a frame can take longer than a whole animation. It then runs slower, but is never skipped. */
const LONGEST_STEP_MS = 50;

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs from 0 to 1 every time `key` changes. */
export const useProgress = (key: string | null, duration: number): number => {
    const [progress, setProgress] = useState({ key, value: 0 });

    useEffect(() => {
        const length = prefersReducedMotion() ? 0 : duration;
        let elapsed = 0;
        let previous: number | null = null;

        let frame = requestAnimationFrame(function step(now) {
            if (previous !== null) elapsed += Math.min(now - previous, LONGEST_STEP_MS);

            previous = now;

            const share = length === 0 ? 1 : Math.min(1, elapsed / length);

            setProgress({ key, value: easeOut(share) });

            if (share < 1) frame = requestAnimationFrame(step);
        });

        return () => cancelAnimationFrame(frame);
    }, [key, duration]);

    return progress.key === key ? progress.value : 0;
};
