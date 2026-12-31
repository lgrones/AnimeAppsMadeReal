import { useEffect, useState } from 'react';

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs from 0 to 1 every time `key` changes. */
export const useProgress = (key: string | null, duration: number): number => {
    const [progress, setProgress] = useState({ key, value: 0 });

    useEffect(() => {
        const start = performance.now();
        const length = prefersReducedMotion() ? 0 : duration;
        let frame = requestAnimationFrame(function step(now) {
            const elapsed = length === 0 ? 1 : Math.min(1, Math.max(0, now - start) / length);

            setProgress({ key, value: easeOut(elapsed) });

            if (elapsed < 1) frame = requestAnimationFrame(step);
        });

        return () => cancelAnimationFrame(frame);
    }, [key, duration]);

    return progress.key === key ? progress.value : 0;
};
