/** Where a finger comes in from to swipe back to the last screen, in pixels from the left. */
const EDGE = 28;
/** A quick tap slips by less than this. Safari would drop it if its movement was prevented, and the button under it would do nothing. */
const SLIP = 6;

/**
 * Safari on the iPhone can miss `touch-action: none` where animated layers lie on top. It then takes the finger
 * for its own scrolling and stops reporting it. While the keyboard is open, it also lets people push the whole
 * page around. React can't prevent that, because its touch listeners are passive. Use as a ref.
 *
 * A finger from the left edge is left to Safari, which otherwise can't go back.
 */
export const keepFinger = (element: HTMLElement | null) => {
    let start: { x: number; y: number } | null = null;

    const onTouchStart = ({ touches: [touch] }: TouchEvent) => { start = touch ? { x: touch.clientX, y: touch.clientY } : null; };

    const onTouchMove = (event: TouchEvent) => {
        const [touch] = event.touches;
        if (!start || !touch || !event.cancelable || start.x < EDGE) return;

        const hasSlipped = event.touches.length === 1 && Math.hypot(touch.clientX - start.x, touch.clientY - start.y) < SLIP;

        if (!hasSlipped) event.preventDefault();
    };

    element?.addEventListener('touchstart', onTouchStart, { passive: true });
    element?.addEventListener('touchmove', onTouchMove, { passive: false });

    return () => {
        element?.removeEventListener('touchstart', onTouchStart);
        element?.removeEventListener('touchmove', onTouchMove);
    };
};
