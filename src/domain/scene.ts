import { Fairy } from './fairy';

/** The scene is always 400 units wide. Its height in units follows the shape of the screen. */
const WIDTH = 400;
const FAIRY_ZONE = 190;
const FAIRY_RADIUS = 31;
/** Distance from the bottom of the scene to the outermost arc, before scaling. */
const ARC_CLEARANCE = 158;

export interface SceneLayout {
    height: number;
    /** Radius of the green disc in the corner. */
    hubRadius: number;
    /** Arcs never grow beyond this, so they stay clear of the fairies. */
    maxRadius: number;
    fairyScale: number;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** A short scene (phone with open keyboard) gets smaller fairies and a smaller hub, so messages stay visible. */
const layout = (pixelWidth: number, pixelHeight: number): SceneLayout => {
    const height = (pixelHeight / pixelWidth) * WIDTH;
    const fairyScale = clamp((height - 300) / 300, 0.5, 1);
    const hubRadius = clamp(height * 0.3, 90, 190);

    return { height, hubRadius, fairyScale, maxRadius: Math.max(hubRadius + 60, height - ARC_CLEARANCE * fairyScale) };
};

const fairyCenter = (fairy: Fairy, { height, fairyScale }: SceneLayout) => {
    const { x, y } = Fairy.look(fairy);

    return { x, y: height - (FAIRY_ZONE - y) * fairyScale };
};

export const Scene = { WIDTH, FAIRY_RADIUS, layout, fairyCenter, clamp };
