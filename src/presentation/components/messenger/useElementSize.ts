import { useCallback, useState } from 'react';

export interface Size {
    width: number;
    height: number;
}

/** Measures an element and keeps up with changes. null until the first measurement. */
export const useElementSize = () => {
    const [size, setSize] = useState<Size | null>(null);
    const ref = useCallback((element: HTMLElement | null) => {
        if (!element) return;

        const observer = new ResizeObserver(([entry]) => {
            if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
        });

        observer.observe(element);

        return () => observer.disconnect();
    }, []);

    return [ref, size] as const;
};
