import { Fairy } from '@domain/fairy';

/** How far the fairies float up and down, in scene units. */
export const FLOAT_HEIGHT = 2;

/** Every fairy starts at a different point of the movement, so they don't float in step. */
export const floatDelay = (fairy: Fairy): string => `${Fairy.ALL.indexOf(fairy) * -0.23}s`;

/**
 * Makes an animation count from the beginning of time instead of the moment its element appeared. This
 * way the line to a fairy moves in step with the fairy, no matter when it was drawn. Use as a ref.
 */
export const keepInStep = (element: Element | null) => {
    for (const animation of element?.getAnimations() ?? []) animation.startTime = 0;
};
