import { useEffect, useState } from 'react';

/** Longer than the two clicks of a double-click are apart. */
const DOUBLE_CLICK_MS = 600;

/** false for a moment after `isShown` turns true, so the second half of a double-click can't confirm anything. */
export const useSettled = (isShown = true): boolean => {
    const [isSettled, setIsSettled] = useState(false);

    useEffect(() => {
        if (!isShown) return;

        const timer = setTimeout(() => setIsSettled(true), DOUBLE_CLICK_MS);

        return () => {
            clearTimeout(timer);
            setIsSettled(false);
        };
    }, [isShown]);

    return isSettled;
};
