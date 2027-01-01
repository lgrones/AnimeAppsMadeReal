import { Arc, type Point, type TextLayout } from './arc';
import { Fairy } from './fairy';
import { Formation } from './formation';

/** The scene is 400 units wide, and its height in units follows the shape of the screen. */
const WIDTH = 400;
/** On a phone held sideways it is the other way round: always this high, and as wide as the screen is. */
const WIDE_HEIGHT = 280;
/** From this much wider than high on, the fairies stand beside the arcs instead of below them. */
const WIDE_SHAPE = 2.2;
/** Space below the newest message there. */
const WIDE_CLEARANCE = 14;
/** How far to the right the places in the back are there. */
const WIDE_BACK_ROW = 120;
const WIDE_FAIRY_SCALE = 0.85;
/** More than usual, because the speaking fairy grows towards the arcs there. */
const WIDE_GAP = 25;
/** From the edges to the middle of the lowest and the highest fairy there, before scaling. */
const WIDE_BOTTOM = 66;
const WIDE_TOP = 54;
const FAIRY_RADIUS = 39;
/** The speaking fairy is this much larger. */
const SPEAKER_SCALE = 1.2;
/** Space between the outermost arc and the fairies. */
const FAIRY_GAP = 16;
/** How much further out the places in the back are. */
const BACK_ROW = 94;
/** A fairy on its way to the back dips down this far, to let the other one pass. */
const DIP = 45;
const FAIRY_MARGIN = 51;
/** Space between the newest message and the bar above the keyboard. */
const KEYBOARD_GAP = 14;
const FAIRY_MAX_ANGLE = (65 * Math.PI) / 180;
/** Distance from the bottom of the scene to the outermost arc, before scaling. Both rows of fairies fit in, with their names. */
const ARC_CLEARANCE = 192;
/** Text is never smaller than this many pixels, however narrow the screen is. */
const MIN_TEXT_PIXELS = 15;
const MAX_TEXT_WIDTH = 280;
/** Whoever set their phone to larger text gets it here too, up to this much. Beyond that, nearly nothing would fit. */
const MAX_TEXT_ZOOM = 1.5;

export interface SceneLayout {
    width: number;
    height: number;
    unitsPerPixel: number;
    /** Whether the fairies stand beside the arcs. */
    isWide: boolean;
    /** Radius of the green disc in the corner. */
    hubRadius: number;
    /** Arcs never grow beyond this, so they stay clear of the fairies. */
    maxRadius: number;
    fairyScale: number;
    text: TextLayout;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/**
 * Narrow screens get larger text in relation to the rest. Very low scenes don't, because there would be
 * no space left for messages. Rounded, so that lines don't break anew with every pixel of a resize.
 */
const textLayout = ({ height, hubRadius, maxRadius, unitsPerPixel, isWide }: Omit<SceneLayout, 'text'>, textZoom: number): TextLayout => {
    const readable = (MIN_TEXT_PIXELS / Arc.TEXT_SIZE) * unitsPerPixel * clamp(textZoom, 1, MAX_TEXT_ZOOM);
    const scale = clamp(readable, 1, isWide ? Infinity : Math.max(1, height / 280));

    const roundedRadius = Math.floor(maxRadius / 20) * 20;

    return {
        scale: Math.ceil(scale * 20) / 20,
        maxWidth: Math.min(MAX_TEXT_WIDTH, roundedRadius * 0.75),
        maxRadius: roundedRadius,
        hubRadius: Math.floor(hubRadius / 10) * 10,
    };
};

/** A low scene gets smaller fairies and a smaller hub, so messages stay visible. `textZoom` is how much larger than usual the user wants text. */
const layout = (pixelWidth: number, pixelHeight: number, textZoom = 1): SceneLayout => {
    const isWide = pixelWidth > pixelHeight * WIDE_SHAPE;
    const unitsPerPixel = isWide ? WIDE_HEIGHT / pixelHeight : WIDTH / pixelWidth;
    const [width, height] = [pixelWidth * unitsPerPixel, pixelHeight * unitsPerPixel];

    const fairyScale = isWide ? WIDE_FAIRY_SCALE : clamp((height - 200) / 350, 0.45, 1);
    const hubRadius = clamp(height * 0.28, 80, 177);
    const maxRadius = isWide ? height - WIDE_CLEARANCE : Math.max(hubRadius + 60, height - ARC_CLEARANCE * fairyScale);

    const shape = { width, height, unitsPerPixel, isWide, hubRadius, fairyScale, maxRadius };

    return { ...shape, text: textLayout(shape, textZoom) };
};

/** Beside the arcs, the front row follows their curve upwards, and the back row stands to the right of it. */
const wideCenter = (place: number, { maxRadius, fairyScale, height }: SceneLayout) => {
    const ring = maxRadius + (WIDE_GAP + FAIRY_RADIUS) * fairyScale;

    const [lowest, highest] = [height - WIDE_BOTTOM * fairyScale, WIDE_TOP * fairyScale];
    const y = lowest + ((highest - lowest) * place) / (Fairy.ALL.length - 1);

    return { x: Math.sqrt(ring ** 2 - y ** 2) + (Formation.isInFront(place) ? 0 : WIDE_BACK_ROW), y };
};

/** The places lie on a ring around the arcs, evenly spaced from the left edge to the right one. */
const placeCenter = (place: number, layout: SceneLayout) => {
    if (layout.isWide) return wideCenter(place, layout);

    const { maxRadius, fairyScale } = layout;
    const ring = maxRadius + (FAIRY_GAP + FAIRY_RADIUS) * fairyScale;

    const first = Math.asin(FAIRY_MARGIN / ring);
    const last = Math.min(FAIRY_MAX_ANGLE, Math.asin(Math.min(1, (WIDTH - FAIRY_MARGIN) / ring)));
    const angle = first + ((last - first) * place) / (Fairy.ALL.length - 1);

    const radius = Formation.isInFront(place) ? ring : ring + BACK_ROW * fairyScale;

    return { x: radius * Math.sin(angle), y: radius * Math.cos(angle) };
};

/** Where a fairy is while the formation changes. `progress` runs from 0 to 1. */
const fairyCenter = (fairy: Fairy, before: Formation, after: Formation, progress: number, layout: SceneLayout) => {
    const place = after.indexOf(fairy);
    const from = placeCenter(before.indexOf(fairy), layout);
    const to = placeCenter(place, layout);

    const isMoving = before[place] !== fairy;
    const dip = isMoving && !Formation.isInFront(place) ? DIP * layout.fairyScale * Math.sin(Math.PI * progress) : 0;

    return { x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress + dip };
};

/**
 * How far everything moves up while the keyboard covers the lower part of the scene, so that the newest message
 * ends right above it. The messages keep their size. The disc and the oldest ones go out of sight instead.
 */
const lift = (outerRadius: number, visibleHeight: number): number => Math.max(0, outerRadius + KEYBOARD_GAP - visibleHeight);

/** How far down the arcs reach at `x`. */
const arcsEnd = (x: number, maxRadius: number): number => Math.sqrt(Math.max(0, maxRadius ** 2 - x ** 2));

/**
 * The stars that leave a trail. One stands in the gap between the first two fairies, the other one in the
 * corner between the arcs, the right edge and the last fairy, which its trail passes behind. In very low
 * scenes they can be out of sight, and then there is nothing to draw.
 */
const contrailStars = (layout: SceneLayout): Point[] => {
    // Beside the fairies there is nothing but sky.
    if (layout.isWide) return [{ x: layout.width * 0.72, y: layout.height * 0.24 }, { x: layout.width * 0.9, y: layout.height * 0.42 }];

    const radius = FAIRY_RADIUS * layout.fairyScale;
    const first = placeCenter(0, layout);
    const second = placeCenter(1, layout);
    const last = placeCenter(Fairy.ALL.length - 1, layout);

    const left = (first.x + radius * SPEAKER_SCALE + second.x - radius) / 2;
    const right = last.x + radius * 0.75;

    return [
        { x: left, y: arcsEnd(left, layout.maxRadius + 24) },
        { x: right, y: (arcsEnd(right, layout.maxRadius) + last.y - radius) / 2 },
    ].filter(({ y }) => y < layout.height);
};

export const Scene = { WIDTH, FAIRY_RADIUS, SPEAKER_SCALE, layout, placeCenter, fairyCenter, contrailStars, lift, clamp, KEYBOARD_GAP };
