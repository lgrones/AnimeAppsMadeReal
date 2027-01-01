import { type MouseEvent, useEffect, useState } from 'react';

/** About as far apart as two taps of a hasty finger. Any longer, and people notice that nothing happens. */
const DOUBLE_TAP_MS = 250;

/**
 * Tells whether a click is meant for what has just appeared, or only the second half of a double-click on what opened
 * it. A mouse counts its clicks, a finger doesn't.
 */
export const useSettled = () => {
    const [isSettled, setIsSettled] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setIsSettled(true), DOUBLE_TAP_MS);

        return () => clearTimeout(timer);
    }, []);

    return ({ detail }: MouseEvent) => isSettled && detail < 2;
};
