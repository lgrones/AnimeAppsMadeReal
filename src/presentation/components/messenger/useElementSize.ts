import { useCallback, useState } from 'react';
import { Keyboard } from './keyboard';

export interface Size {
    width: number;
    height: number;
    /** The height without a keyboard, and with a single line in the composer. */
    fullHeight: number;
    /** How much larger than usual the user wants text to be. */
    textZoom: number;
}

/** What browsers use unless their user asks for something else. */
const USUAL_TEXT = 16;

const readTextZoom = (): number => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) / USUAL_TEXT;

const measurements = new Set<() => void>();

/** Measures everything right now. Otherwise changes only arrive after the browser has painted once. */
export const measureNow = () => {
    for (const measure of measurements) measure();
};

/** How much higher than usual the bar below the element is, because of a long draft or an error. */
const growthOfBarBelow = (element: HTMLElement): number => {
    const bar = element.nextElementSibling;
    if (!(bar instanceof HTMLElement)) return 0;

    return Math.max(0, bar.offsetHeight - Number.parseFloat(getComputedStyle(bar).minHeight));
};

/** Measures an element and keeps up with changes. null until the first measurement. */
export const useElementSize = () => {
    const [size, setSize] = useState<Size | null>(null);
    const ref = useCallback((element: HTMLElement | null) => {
        if (!element) return;

        const measure = () => {
            const { clientWidth: width, clientHeight: height } = element;
            const textZoom = readTextZoom();
            const ownHeight = Math.round(height + growthOfBarBelow(element));

            setSize(previous => {
                const isSame = previous?.width === width;
                const fullHeight = isSame && Keyboard.mayBeOpen() ? Math.max(previous.fullHeight, ownHeight) : ownHeight;

                return isSame && previous.height === height && previous.fullHeight === fullHeight && previous.textZoom === textZoom ? previous : { width, height, fullHeight, textZoom };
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
