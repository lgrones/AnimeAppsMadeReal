import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
    const viewport = window.visualViewport;

    viewport?.addEventListener('resize', onChange);
    viewport?.addEventListener('scroll', onChange);

    return () => {
        viewport?.removeEventListener('resize', onChange);
        viewport?.removeEventListener('scroll', onChange);
    };
};

/** On iOS the keyboard covers the page instead of shrinking it. Returns the space that is left, or null. */
const read = (): string | null => {
    const viewport = window.visualViewport;
    if (!viewport || viewport.scale > 1.01 || window.innerHeight - viewport.height < 100) return null;

    return `${Math.round(viewport.offsetTop)} ${Math.round(viewport.height)}`;
};

export const useKeyboardInset = () => {
    const [top, height] = useSyncExternalStore(subscribe, read)?.split(' ') ?? [];

    return top && height ? { top: `${top}px`, height: `${height}px` } : undefined;
};
