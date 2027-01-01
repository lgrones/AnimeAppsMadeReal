/**
 * Whether somebody can write in it, which a switch is not for, although it is an input too. Fields in dialogs are left to
 * Safari, because dialogs don't shrink with the messenger.
 */
const isOwnField = (target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement =>
    target instanceof Element && target.matches('input:not([readonly], [type="checkbox"]), textarea:not([readonly])') && !target.closest('dialog');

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

/** On a touch keyboard there is no Shift+Enter, so Enter breaks the line there and only the button sends. */
const isTouch = (): boolean => matchMedia('(pointer: coarse)').matches;

/**
 * While somebody composes Japanese, keys like Enter and Escape belong to that. Safari says it is over one key too early,
 * and only the old code 229 gives that key away: https://bugs.webkit.org/show_bug.cgi?id=165004
 */
const isComposing = (event: KeyboardEvent): boolean => event.isComposing || event.keyCode === 229;

const isSendKey = (event: KeyboardEvent): boolean => event.key === 'Enter' && !event.shiftKey && !isComposing(event) && !isTouch();

/** Android makes the page lower instead of covering it, and doesn't tell why. A field that is being written in is the only sign. */
const mayBeOpen = (): boolean => visibleHeight() !== null || (isTouch() && isOwnField(document.activeElement));

export const Keyboard = { isOwnField, isTouch, isComposing, isSendKey, visibleHeight, mayBeOpen };
