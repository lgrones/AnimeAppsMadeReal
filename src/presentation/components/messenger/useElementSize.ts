import { useCallback, useState } from 'react';
import { Keyboard } from './keyboard';

export interface Size {
    width: number;
    height: number;
    /** The height without a keyboard. */
    fullHeight: number;
}

const measurements = new Set<() => void>();

/** Measures everything right now. Otherwise changes only arrive after the browser has painted once. */
export const measureNow = () => {
    for (const measure of measurements) measure();
};

/** Measures an element and keeps up with changes. null until the first measurement. */
export const useElementSize = () => {
    const [size, setSize] = useState<Size | null>(null);
    const ref = useCallback((element: HTMLElement | null) => {
        if (!element) return;

        const measure = () => {
            const { clientWidth: width, clientHeight: height } = element;

            setSize(previous => {
                const isSame = previous?.width === width;
                const fullHeight = Keyboard.visibleHeight() === null || !isSame ? height : previous.fullHeight;

                return isSame && previous.height === height && previous.fullHeight === fullHeight ? previous : { width, height, fullHeight };
            });
        };

        const observer = new ResizeObserver(measure);

        observer.observe(element);
        measurements.add(measure);

        return () => {
            observer.disconnect();
            measurements.delete(measure);
        };
    }, []);

    return [ref, size] as const;
};
