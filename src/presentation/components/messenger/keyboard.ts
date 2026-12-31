/** Fields in dialogs are left to Safari, because dialogs don't shrink with the messenger. */
const isOwnField = (target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement =>
    target instanceof Element && target.matches('input:not([readonly]), textarea:not([readonly])') && !target.closest('dialog');

/**
 * On iOS the keyboard covers the page instead of shrinking it. Returns the height that is left, or null. Without
 * a focused field the keyboard is on its way out, and the messenger should be back before it is gone.
 *
 * The height of the root element is the only one that stays the same: `innerHeight` shrinks as Safari moves the page up.
 */
const visibleHeight = (): number | null => {
    const viewport = window.visualViewport;
    if (!viewport || viewport.scale > 1.01 || !isOwnField(document.activeElement)) return null;

    // Any difference counts, because with a real keyboard iOS only shows a low bar. Less than a pixel is rounding.
    const isOpen = document.documentElement.clientHeight - viewport.height * viewport.scale > 1;

    return isOpen ? Math.round(viewport.height) : null;
};

export const Keyboard = { isOwnField, visibleHeight };
