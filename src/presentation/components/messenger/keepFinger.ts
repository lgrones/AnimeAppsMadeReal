/**
 * Safari on the iPhone can miss `touch-action: none` where animated layers lie on top. It then takes the finger
 * for its own scrolling and stops reporting it. While the keyboard is open, it also lets people push the whole
 * page around. React can't prevent that, because its touch listeners are passive. Use as a ref.
 */
export const keepFinger = (element: HTMLElement | null) => {
    const onTouchMove = (event: TouchEvent) => {
        if (event.cancelable) event.preventDefault();
    };

    element?.addEventListener('touchmove', onTouchMove, { passive: false });

    return () => element?.removeEventListener('touchmove', onTouchMove);
};
