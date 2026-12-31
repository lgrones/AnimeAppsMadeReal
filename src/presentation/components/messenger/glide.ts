import { prefersReducedMotion } from './useProgress';

/** About how the keyboard of the iPhone moves. Browsers don't tell. */
const TIMING: KeyframeAnimationOptions = { duration: 250, easing: 'cubic-bezier(0.38, 0.7, 0.125, 1)' };

const tops = new Map<HTMLElement, number>();
let running: Animation[] = [];

const moving = () => document.querySelectorAll<HTMLElement>('[data-glide="bar"], [data-glide="stage"]');
const windows = () => document.querySelectorAll<HTMLElement>('[data-glide="window"]');

const topOf = (element: HTMLElement): number => element.getBoundingClientRect().top;

/** Call this right before the layout changes. In the middle of a movement it notes how far that has come. */
const remember = () => {
    tops.clear();

    for (const element of moving()) tops.set(element, topOf(element));
};

/**
 * Call this right after the layout has changed. What is marked with `data-glide` moves up or down from where it was
 * to its new place. The browser only shifts finished pictures for that, so nothing has to be laid out or painted on
 * the way. The "window" around the "stage" gets `data-gliding` meanwhile, so that it doesn't cut anything off.
 */
const play = () => {
    for (const animation of running) animation.cancel();

    running = [];

    if (prefersReducedMotion()) return;

    for (const element of moving()) {
        const before = tops.get(element);
        if (before === undefined) continue;

        const distance = before - topOf(element);
        const { translate } = getComputedStyle(element);
        const [x = 0, y = 0] = translate === 'none' ? [] : translate.split(' ').map(Number.parseFloat);

        running.push(element.animate({ translate: [`${x}px ${y + distance}px`, `${x}px ${y}px`] }, TIMING));
    }

    if (running.length === 0) return;

    for (const element of windows()) element.toggleAttribute('data-gliding', true);

    // A movement that was cut off by the next one leaves the cleaning up to that one.
    const current = running;

    void Promise.allSettled(current.map(animation => animation.finished)).then(() => {
        if (running !== current) return;

        for (const element of windows()) element.toggleAttribute('data-gliding', false);
    });
};

export const Glide = { remember, play };
