import { Fairy } from './fairy';

/** The scene is always 400 units wide. Its height in units follows the shape of the screen. */
const WIDTH = 400;
const FAIRY_RADIUS = 31;
/** Space between the outermost arc and the fairies. */
const FAIRY_GAP = 10;
/** Every second fairy stands this much further out. */
const FAIRY_ZIGZAG = 38;
const FAIRY_MARGIN = 40;
const FAIRY_MAX_ANGLE = (65 * Math.PI) / 180;
/** Distance from the bottom of the scene to the outermost arc, before scaling. */
const ARC_CLEARANCE = 138;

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
    const fairyScale = clamp((height - 200) / 350, 0.45, 1);
    const hubRadius = clamp(height * 0.28, 80, 177);

    return { height, hubRadius, fairyScale, maxRadius: Math.max(hubRadius + 60, height - ARC_CLEARANCE * fairyScale) };
};

/** The fairies stand on a ring around the arcs, evenly spaced from the left edge to the right one. */
const fairyCenter = (fairy: Fairy, { maxRadius, fairyScale }: SceneLayout) => {
    const index = Fairy.ALL.indexOf(fairy);
    const ring = maxRadius + (FAIRY_GAP + FAIRY_RADIUS) * fairyScale;

    const first = Math.asin(FAIRY_MARGIN / ring);
    const last = Math.min(FAIRY_MAX_ANGLE, Math.asin(Math.min(1, (WIDTH - FAIRY_MARGIN) / ring)));
    const angle = first + ((last - first) * index) / (Fairy.ALL.length - 1);

    const radius = ring + (index % 2) * FAIRY_ZIGZAG * fairyScale;

    return { x: radius * Math.sin(angle), y: radius * Math.cos(angle) };
};

export const Scene = { WIDTH, FAIRY_RADIUS, layout, fairyCenter, clamp };
