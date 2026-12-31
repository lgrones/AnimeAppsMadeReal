import { type CSSProperties, useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { Glide } from './glide';
import { Keyboard } from './keyboard';
import { measureNow } from './useElementSize';

const TAP_MS = 400;
const TAP_PIXELS = 10;

const subscribe = (onStoreChange: () => void) => {
    const onChange = () => {
        Glide.remember();
        onStoreChange();
    };

    window.visualViewport?.addEventListener('resize', onChange);
    document.addEventListener('focusin', onChange);
    document.addEventListener('focusout', onChange);

    return () => {
        window.visualViewport?.removeEventListener('resize', onChange);
        document.removeEventListener('focusin', onChange);
        document.removeEventListener('focusout', onChange);
    };
};

/** Safari moves the whole page up to show a field that was tapped, but not if a script focuses it like this. */
const focusInPlace = () => {
    let start: { x: number; y: number; time: number } | null = null;

    const onTouchStart = ({ touches, timeStamp }: TouchEvent) => {
        const [touch] = touches;

        start = touch && touches.length === 1 ? { x: touch.clientX, y: touch.clientY, time: timeStamp } : null;
    };

    const onTouchEnd = (event: TouchEvent) => {
        const { target, timeStamp } = event;
        const [touch] = event.changedTouches;
        if (!start || !touch || !event.cancelable || !Keyboard.isOwnField(target) || target === document.activeElement) return;

        const isTap = timeStamp - start.time < TAP_MS && Math.hypot(touch.clientX - start.x, touch.clientY - start.y) < TAP_PIXELS;
        if (!isTap) return;

        event.preventDefault();
        target.focus({ preventScroll: true });
        target.setSelectionRange(target.value.length, target.value.length);
    };

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: false });

    return () => {
        document.removeEventListener('touchstart', onTouchStart);
        document.removeEventListener('touchend', onTouchEnd);
    };
};

/** Keeps the messenger above the keyboard. Returns the style for it. */
export const useKeyboardInset = () => {
    const height = useSyncExternalStore(subscribe, Keyboard.visibleHeight);

    useEffect(focusInPlace, []);

    // The page has its new height. Now the scene in it follows, and then everything glides there, all before the browser paints.
    useLayoutEffect(() => {
        measureNow();
        queueMicrotask(Glide.play);
    }, [height]);

    useEffect(() => {
        if (height === null) return;

        // Everything fits above the keyboard, so wherever Safari moves the page, it can go back.
        const moveBack = () => {
            if (window.scrollY !== 0 || window.visualViewport?.offsetTop !== 0) window.scrollTo(0, 0);
        };

        moveBack();
        // In a screen that scrolls, the field may now be further down than the space that is left.
        document.activeElement?.scrollIntoView({ block: 'nearest' });

        window.addEventListener('scroll', moveBack);
        window.visualViewport?.addEventListener('scroll', moveBack);

        return () => {
            window.removeEventListener('scroll', moveBack);
            window.visualViewport?.removeEventListener('scroll', moveBack);
        };
    }, [height]);

    // The keyboard covers the home bar, so there is no need to stay clear of that.
    return height === null ? undefined : ({ '--visible-height': `${height}px`, '--safe-bottom': '0px' } as CSSProperties);
};
